/**
 * Keeps the open artwork saved.
 *
 * It watches the editor store, so no control has to remember to save. A project
 * is created the first time an animation is applied, not on upload: opening a
 * file to look at it should not use up one of a free account's places.
 *
 * Nothing here may lose work. A save that fails is tried again, a save that is
 * refused says why, and when the same project changed somewhere else the person
 * chooses which version stays.
 */
import { EDITOR_PATH } from '@/lib/routes'
import { create } from 'zustand'
import { DEFAULT_ARTWORK, DEFAULT_PARAMS } from '@/types'
import type { EditorState } from '@/types'
import { useEditorStore } from '@/lib/store/editor'
import { sanitizeSvgClient } from '@/lib/svg/sanitize'
import {
  createProject, fetchProject, packSource, ProjectError, unpackSource, updateProject,
} from './client'
import type { ProjectDetail, ProjectState } from './format'

/** The built-in example is not anyone's work, until they rename it. */
export const EXAMPLE_FILE_NAME = 'Logo White.svg'
/** Our own artwork, which is not saved as someone's project. The ending is set by lib/start/samples. */
const isExample = (fileName: string) => fileName === EXAMPLE_FILE_NAME || fileName.endsWith(' sample.svg')

const SAVE_DELAY_MS = 1200
/** How long the sign-in state may take before opening a project counts as failed. */
const SIGN_IN_WAIT_MS = 12_000
const RETRY_MS = [3_000, 8_000, 20_000, 60_000]
/** Refusals that waiting can fix. Everything else needs the person. */
const TEMPORARY = new Set(['offline', 'unavailable', 'rate_limited'])
/** Refusals that may be gone when the person comes back from another tab. */
const RECHECK_ON_FOCUS = new Set(['project_limit', 'sign_in', 'read_only'])

export type SaveStatus =
  | 'none' | 'example' | 'signed_out'
  | 'saving' | 'saved' | 'retrying' | 'blocked'

type ProjectSession = {
  projectId: string | null
  status: SaveStatus
  problem: { code: string; message: string } | null
  /** Set while a saved project is being opened, and when that fails. */
  opening: { id: string; error: { code: string; message: string } | null } | null
}

export const useProjectSession = create<ProjectSession>()(() => ({
  projectId: null, status: 'none', problem: null, opening: null,
}))

type Snapshot = { name: string; source: string; state: string }
/** A change on its way to the server. */
type Owed = { snapshot: Snapshot; state: ProjectState }

/** One piece of artwork and what the server is known to hold of it. */
type Entry = {
  artworkId: string
  id: string | null
  revision: number
  editable: boolean
  ownerId: string | null
  /** What was last saved. Null means unknown, so everything is sent. */
  baseline: Snapshot | null
  /** Chosen before the first attempt, so a retried create cannot make two. */
  draftId: string | null
  createAttempts: number
  retries: number
  problem: { code: string; message: string; source: string } | null
  serverRevision: number | null
  /** The latest change not saved yet, kept so that opening something else cannot drop it. */
  owed: Owed | null
}

const entries = new Map<string, Entry>()
let active: Entry | null = null
/** Undefined until the sign-in state is known. */
let userId: string | null | undefined
let timer: ReturnType<typeof setTimeout> | null = null
let running: Promise<void> | null = null
let openRequest = 0

const newEntry = (artworkId: string): Entry => ({
  artworkId, id: null, revision: 0, editable: true, ownerId: null, baseline: null,
  draftId: null, createAttempts: 0, retries: 0, problem: null, serverRevision: null, owed: null,
})

// ── Snapshots ─────────────────────────────────────────────────

/** JSON with sorted keys: Postgres does not keep the order they were sent in. */
export function stableJson(value: unknown): string {
  return JSON.stringify(value, (_key, inner: unknown) => (
    inner && typeof inner === 'object' && !Array.isArray(inner)
      ? Object.fromEntries(Object.entries(inner).sort(([a], [b]) => (a < b ? -1 : 1)))
      : inner
  ))
}

export const projectName = (fileName: string) =>
  fileName.replace(/\.svg$/i, '').trim().slice(0, 120) || 'Untitled'

function projectState(editor: EditorState): ProjectState {
  const { svgLayers, artworkId, activePresetId, customAnimationPlan, params, artwork, format, isFragmented } = editor
  return { version: 1, svgLayers: svgLayers!, artworkId, activePresetId, customAnimationPlan, params, artwork, format, isFragmented }
}

const isAnimated = (editor: EditorState) => Boolean(editor.activePresetId || editor.customAnimationPlan)

const snapshotOf = (editor: EditorState): Snapshot => ({
  name: projectName(editor.svgFileName),
  source: editor.svgSource!,
  state: stableJson(projectState(editor)),
})

const same = (a: Snapshot | null, b: Snapshot) =>
  a !== null && a.name === b.name && a.state === b.state && a.source === b.source

// ── Deciding what to do ───────────────────────────────────────

const show = (status: SaveStatus, problem: ProjectSession['problem'] = null) => {
  const current = useProjectSession.getState()
  const projectId = active?.id ?? null
  if (current.status === status && current.projectId === projectId && current.problem?.code === problem?.code) return
  useProjectSession.setState({ status, projectId, problem })
  syncAddress(projectId)
}

/** Keeps the address pointing at the open project, so a reload returns to it. */
function syncAddress(projectId: string | null): void {
  if (typeof window === 'undefined' || window.location.pathname !== EDITOR_PATH) return
  if (useProjectSession.getState().opening) return
  const url = new URL(window.location.href)
  if (url.searchParams.get('project') === projectId) return
  if (projectId) url.searchParams.set('project', projectId)
  else url.searchParams.delete('project')
  window.history.replaceState(null, '', url)
}

function clearTimer(): void {
  if (timer) clearTimeout(timer)
  timer = null
}

/** Compares the editor with what is saved, and plans a save when they differ. */
function evaluate(delay = SAVE_DELAY_MS): void {
  const editor = useEditorStore.getState()
  if (!editor.svgSource || !editor.svgLayers || !editor.artworkId) {
    leave()
    return show('none')
  }
  if (active?.artworkId !== editor.artworkId) {
    leave()
    active = entries.get(editor.artworkId) ?? newEntry(editor.artworkId)
    entries.set(editor.artworkId, active)
  }
  const entry = active

  if (!entry.id) {
    if (isExample(editor.svgFileName)) return show(isAnimated(editor) ? 'example' : 'none')
    if (!isAnimated(editor) || userId === undefined) return show('none')
  }
  if (userId === undefined) return
  if (userId === null) return show('signed_out')
  // Whoever is signed in when it is made owns it, so it cannot be saved into
  // the account of the next person to sign in here.
  entry.ownerId ??= userId
  if (entry.ownerId !== userId) {
    return show('blocked', { code: 'other_account', message: 'This artwork was made in another account.' })
  }

  // Between two styles there is a moment with none. That is not a change to keep.
  if (!isAnimated(editor)) return show(entry.id ? 'saved' : 'none')
  const snapshot = snapshotOf(editor)
  if (same(entry.baseline, snapshot)) {
    clearTimer()
    entry.owed = null
    return show('saved')
  }
  if (!entry.editable) {
    return show('blocked', {
      code: 'read_only',
      message: 'This project is over the free limit. You can open and export it, but changes aren’t saved.',
    })
  }
  if (entry.problem) {
    const aboutFile = ['too_large', 'unsafe', 'unreadable', 'invalid'].includes(entry.problem.code)
    if (!aboutFile || entry.problem.source === snapshot.source) return show('blocked', entry.problem)
    entry.problem = null
  }
  entry.owed = { snapshot, state: projectState(editor) }
  // A retry is already waiting its turn; a new change must not hurry it.
  if (entry.retries > 0 && timer) return
  show(entry.retries > 0 ? 'retrying' : 'saving')
  clearTimer()
  timer = setTimeout(() => { timer = null; void save() }, delay)
}

// ── Saving ────────────────────────────────────────────────────

function save(): Promise<void> {
  // One at a time: the next save needs the revision this one returns.
  running ??= saveOnce().finally(() => { running = null })
  return running
}

async function saveOnce(): Promise<void> {
  const entry = active
  if (!entry?.owed || !userId) return
  await write(entry, entry.owed, userId)
  if (entry === active) evaluate(entry.retries > 0 ? retryDelay(entry) : undefined)
}

const retryDelay = (entry: Entry) => RETRY_MS[Math.min(entry.retries, RETRY_MS.length) - 1]

/** Lets go of the open artwork. A change it still owes is saved in the background. */
function leave(): void {
  clearTimer()
  const entry = active
  active = null
  if (entry?.owed && !entry.problem && userId && entry.ownerId === userId) void finish(entry, userId)
}

async function finish(entry: Entry, owner: string): Promise<void> {
  while (entry.owed && !entry.problem && userId === owner && entry !== active) {
    if (entry.retries > 0) await new Promise(resolve => setTimeout(resolve, retryDelay(entry)))
    while (running) await running
    if (!entry.owed || userId !== owner || entry === active) return
    running = write(entry, entry.owed, owner).finally(() => { running = null })
    await running
  }
}

async function write(entry: Entry, owed: Owed, owner: string): Promise<void> {
  const { snapshot, state } = owed
  try {
    if (!entry.id) {
      entry.draftId ??= crypto.randomUUID()
      const retried = entry.createAttempts++ > 0
      const created = await createProject({
        id: entry.draftId, name: snapshot.name, source: packSource(snapshot.source), state,
      })
      entry.id = created.id
      entry.revision = created.revision
      entry.ownerId = owner
      // A retry may have found the first attempt already stored, with older work.
      entry.baseline = retried ? null : snapshot
    } else {
      const base = entry.baseline
      const saved = await updateProject(entry.id, {
        revision: entry.revision,
        ...(base?.name !== snapshot.name && { name: snapshot.name }),
        ...(base?.source !== snapshot.source && { source: packSource(snapshot.source) }),
        ...(base?.state !== snapshot.state && { state }),
      })
      entry.revision = saved.revision
      entry.baseline = snapshot
    }
    entry.retries = 0
    if (entry.owed === owed && entry.baseline) entry.owed = null
  } catch (error) {
    await handleFailure(entry, snapshot, error)
  }
}

async function handleFailure(entry: Entry, snapshot: Snapshot, error: unknown): Promise<void> {
  const problem = error instanceof ProjectError
    ? { code: error.code, message: error.message }
    : { code: 'unavailable', message: 'Saving isn’t working right now. We’ll keep trying.' }

  if (problem.code === 'id_taken') { entry.draftId = null; entry.retries++; return }

  if (problem.code === 'conflict' && entry.id) {
    try {
      const latest = await fetchProject(entry.id)
      const stored: Snapshot = { name: latest.name, source: unpackSource(latest.source), state: stableJson(latest.state) }
      // Our own save arrived and only its answer was lost.
      if (same(stored, snapshot)) {
        entry.revision = latest.revision
        entry.baseline = snapshot
        entry.retries = 0
        entry.owed = null
        return
      }
      entry.serverRevision = latest.revision
    } catch {
      // Whether it is a real conflict is still unknown. Ask again later.
      entry.retries++
      return
    }
  }

  if (TEMPORARY.has(problem.code)) { entry.retries++; return }
  entry.retries = 0
  entry.problem = { ...problem, source: snapshot.source }
}

/** Saves now instead of after the pause. Resolves when nothing is in flight. */
export async function flushProject(): Promise<void> {
  while (running) await running
  if (!timer) return
  clearTimer()
  await save()
}

// ── Opening ───────────────────────────────────────────────────

async function applyDetail(detail: ProjectDetail, isCurrent: () => boolean): Promise<void> {
  // The server refuses unsafe artwork but does not clean it.
  const source = await sanitizeSvgClient(unpackSource(detail.source))
  if (!isCurrent()) return
  const { version: _version, ...state } = detail.state
  const artworkId = state.artworkId ?? `saved:${detail.id.replaceAll('-', '').slice(0, 16)}`
  const editor: Partial<EditorState> = {
    ...state,
    artworkId,
    params: { ...DEFAULT_PARAMS, ...state.params },
    artwork: { ...DEFAULT_ARTWORK, ...state.artwork },
    svgSource: source,
    svgFileName: detail.name,
    svgHasGroups: true,
  }
  const entry: Entry = {
    ...newEntry(artworkId),
    id: detail.id, revision: detail.revision, editable: detail.editable, ownerId: userId ?? null,
  }
  entries.set(artworkId, entry)
  active = entry
  useProjectSession.setState({ opening: null })
  entry.baseline = snapshotOf({ ...useEditorStore.getState(), ...editor })
  useEditorStore.setState(editor)
  // The opened project is the starting point; undo must not empty it.
  useEditorStore.temporal.getState().clear()
  evaluate()
}

export async function openProject(id: string): Promise<void> {
  // Kept from the start: signing in or reloading comes back to this address.
  useProjectSession.setState({ opening: null })
  syncAddress(id)
  const request = ++openRequest
  const isCurrent = () => request === openRequest
  useProjectSession.setState({ opening: { id, error: null } })
  // Until the sign-in state is known the answer could only be a refusal.
  if (userId === undefined) {
    // Setting the user opens it. If that never comes, say so instead of waiting for good.
    setTimeout(() => {
      if (!isCurrent() || userId !== undefined) return
      useProjectSession.setState({ opening: { id, error: { code: 'offline', message: 'We couldn’t check who is signed in. Check your connection and try again.' } } })
    }, SIGN_IN_WAIT_MS)
    return
  }
  if (userId === null) {
    useProjectSession.setState({ opening: { id, error: { code: 'sign_in', message: 'Sign in to open this project.' } } })
    return
  }
  try {
    await applyDetail(await fetchProject(id), isCurrent)
  } catch (error) {
    if (!isCurrent()) return
    const known = error instanceof ProjectError
    useProjectSession.setState({ opening: { id, error: {
      code: known ? error.code : 'unreadable',
      message: known && error.code !== 'offline' && error.code !== 'unavailable'
        ? error.message
        : 'We couldn’t open this project. Check your connection and try again.',
    } } })
  }
}

/** Leaves the open project, or the attempt to open one, for an empty editor. */
export function closeProject(): void {
  openRequest++
  if (active) entries.delete(active.artworkId)
  leave()
  useProjectSession.setState({ opening: null })
  useEditorStore.getState().clearSvg()
  useEditorStore.temporal.getState().clear()
  evaluate()
  syncAddress(null)
}

/**
 * A file opened again starts a project of its own. Its contents and name match
 * the earlier one, so without this it would be saved over that project.
 */
export function startAfresh(artworkId: string): void {
  entries.delete(artworkId)
  if (active?.artworkId === artworkId) leave()
}

/** A project deleted from the home screen must not be saved to again. */
export function forgetProject(id: string): void {
  for (const [key, entry] of entries) {
    if (entry.id !== id) continue
    entry.owed = null
    entries.delete(key)
  }
  if (active?.id === id) closeProject()
}

// ── Settling a refusal ────────────────────────────────────────

/** Two versions exist: keep the one on this screen, or the one on the server. */
export async function resolveConflict(keep: 'mine' | 'theirs'): Promise<void> {
  const entry = active
  if (!entry?.id) return
  if (keep === 'theirs') return openProject(entry.id)
  entry.revision = entry.serverRevision ?? entry.revision
  entry.baseline = null
  entry.problem = null
  evaluate(0)
}

/** Keeps the work as a project of its own, when its old one is out of reach. */
export function saveAsCopy(): void {
  if (!active) return
  const fresh = newEntry(active.artworkId)
  entries.set(fresh.artworkId, fresh)
  active = fresh
  evaluate(0)
}

function recheck(): void {
  if (!active || (active.editable && !(active.problem && RECHECK_ON_FOCUS.has(active.problem.code)))) return
  // Pro may have been bought, or room made, since. The server has the last word.
  active.editable = true
  active.problem = null
  evaluate(0)
}

// ── Leaving and coming back ───────────────────────────────────

export type DraftProject = { id: string; revision: number; ownerId: string; clean: boolean }

/** Who the open artwork belongs to, whether or not it is a project yet. */
export const draftOwner = (): string | null => active?.ownerId ?? null

/** What the session draft has to remember to carry on with the same project. */
export function draftProject(): DraftProject | null {
  const editor = useEditorStore.getState()
  if (!active?.id || !active.ownerId || !editor.svgSource) return null
  return {
    id: active.id, revision: active.revision, ownerId: active.ownerId,
    clean: !isAnimated(editor) || same(active.baseline, snapshotOf(editor)),
  }
}

/** Reconnects a restored draft with its project. */
export function adoptDraftProject(project: DraftProject | null, ownerId: string | null = null): void {
  const editor = useEditorStore.getState()
  if (project && editor.artworkId && editor.svgSource) {
    active = {
      ...newEntry(editor.artworkId),
      id: project.id, revision: project.revision, ownerId: project.ownerId,
      baseline: project.clean ? snapshotOf(editor) : null,
    }
    entries.set(active.artworkId, active)
  } else if (ownerId && editor.artworkId) {
    active = { ...newEntry(editor.artworkId), ownerId }
    entries.set(active.artworkId, active)
  }
  evaluate()
}

/** The draft shows at once; if the project moved on elsewhere, catch up. */
async function catchUp(): Promise<void> {
  const entry = active
  if (!entry?.id || !same(entry.baseline, snapshotOf(useEditorStore.getState()))) return
  try {
    const latest = await fetchProject(entry.id)
    const untouched = () => active === entry && same(entry.baseline, snapshotOf(useEditorStore.getState()))
    if (latest.revision > entry.revision && untouched()) await applyDetail(latest, untouched)
    else entry.editable = latest.editable
  } catch { /* the next save reports what is wrong */ }
}

export function setProjectUser(next: string | null): void {
  if (next === userId) return
  const first = userId === undefined
  userId = next
  const { opening } = useProjectSession.getState()
  if (opening) { void openProject(opening.id); return }
  evaluate(0)
  if (first && next && active?.ownerId === next) void catchUp()
}

/** Starts watching the editor. Returns how to stop. */
export function startAutosave(): () => void {
  const stopWatching = useEditorStore.subscribe((now, before) => {
    if (
      now.svgSource !== before.svgSource || now.svgFileName !== before.svgFileName ||
      now.artworkId !== before.artworkId || now.activePresetId !== before.activePresetId ||
      now.customAnimationPlan !== before.customAnimationPlan || now.params !== before.params ||
      now.artwork !== before.artwork ||
      now.format !== before.format || now.isFragmented !== before.isFragmented
    ) evaluate()
  })
  const onHide = () => { if (document.visibilityState === 'hidden') void flushProject() }
  const onOnline = () => {
    if (active?.retries) { clearTimer(); evaluate(0) }
  }
  document.addEventListener('visibilitychange', onHide)
  window.addEventListener('online', onOnline)
  window.addEventListener('focus', recheck)
  evaluate()
  recheck()
  return () => {
    stopWatching()
    document.removeEventListener('visibilitychange', onHide)
    window.removeEventListener('online', onOnline)
    window.removeEventListener('focus', recheck)
    void flushProject()
  }
}

/** For tests: forgets everything between cases. */
export function resetProjectSession(): void {
  clearTimer()
  entries.clear()
  active = null
  userId = undefined
  running = null
  openRequest++
  useProjectSession.setState({ projectId: null, status: 'none', problem: null, opening: null })
}

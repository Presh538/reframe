/**
 * Keeps the artwork when the page goes away and comes back.
 *
 * Signing in with Google and paying on Polar both leave the site, and the
 * editor holds everything in memory, so people returned from paying to an
 * empty canvas. The draft goes to sessionStorage: it never leaves the browser,
 * and it is gone when the tab closes.
 */
import { DEFAULT_ARTWORK, DEFAULT_PARAMS } from '@/types'
import type { EditorState } from '@/types'
import { useEditorStore } from '@/lib/store/editor'
import { draftOwner, draftProject, type DraftProject } from '@/lib/projects/session'

const KEY = 'rf-draft-v1'

const FIELDS = [
  'svgSource', 'svgFileName', 'svgLayers', 'artworkId', 'activePresetId',
  'customAnimationPlan', 'params', 'artwork', 'format', 'isFragmented',
] as const
type Draft = Pick<EditorState, (typeof FIELDS)[number]>
/** The saved project the draft belongs to, if it has one. */
type StoredDraft = Draft & { project?: DraftProject | null; owner?: string | null }

/** Writes the current artwork, or clears the draft when there is none. */
export function saveDraft(): void {
  try {
    const state = useEditorStore.getState()
    if (!state.svgSource) { sessionStorage.removeItem(KEY); return }
    const draft = Object.fromEntries(FIELDS.map(field => [field, state[field]]))
    sessionStorage.setItem(KEY, JSON.stringify({ ...draft, project: draftProject(), owner: draftOwner() }))
  } catch {
    // Over the browser's quota (a very large SVG) or storage is blocked. An
    // older draft would bring back the wrong artwork, so drop it.
    try { sessionStorage.removeItem(KEY) } catch { /* nothing to clear */ }
  }
}

export function clearDraft(): void {
  try { sessionStorage.removeItem(KEY) } catch { /* storage is blocked, so there is none */ }
}

/**
 * Puts a saved draft back. With `projectId`, only a draft of that project
 * counts. Returns the project it belongs to, or null when nothing was restored.
 */
export function restoreDraft(projectId: string | null = null): { project: DraftProject | null; owner: string | null } | null {
  try {
    if (useEditorStore.getState().svgSource) return null
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return null
    const { project = null, owner = null, ...draft } = JSON.parse(raw) as StoredDraft
    if (typeof draft.svgSource !== 'string' || !draft.svgLayers) return null
    if (projectId && project?.id !== projectId) return null
    useEditorStore.setState({ ...draft, params: { ...DEFAULT_PARAMS, ...draft.params }, artwork: { ...DEFAULT_ARTWORK, ...draft.artwork } })
    // The restored artwork is the starting point; undo must not empty it.
    useEditorStore.temporal.getState().clear()
    return { project, owner }
  } catch {
    return null
  }
}

/** Automatic saving, against a small in-memory stand-in for /api/projects. */
import { DEFAULT_PARAMS } from '@/types'
import { useEditorStore } from '@/lib/store/editor'
import {
  adoptDraftProject, closeProject, draftProject, EXAMPLE_FILE_NAME, flushProject, openProject, resetProjectSession,
  resolveConflict, setProjectUser, startAfresh, startAutosave, useProjectSession,
} from '@/lib/projects/session'
import { unpackSource } from '@/lib/projects/client'
import { whenEdited } from '@/lib/projects/when'

jest.mock('@/lib/svg/sanitize', () => ({ sanitizeSvgClient: async (svg: string) => svg }))

type Row = { id: string; name: string; source: string; state: unknown; revision: number }
let rows: Map<string, Row>
let calls: { method: string; body: Record<string, unknown> | null }[]
/** Decides the fate of a request: an answer, 'drop' (stored, answer lost) or 'offline'. */
let fate: (method: string) => 'offline' | 'drop' | { status: number; body: object } | null
let stop: () => void

const summary = ({ id, name, revision }: Row) => ({ id, name, revision, createdAt: '', updatedAt: '', editable: true })
const answer = (status: number, body: object) => ({ ok: status < 400, status, json: async () => body })

async function api(path: string, init: RequestInit = {}) {
  const method = init.method ?? 'GET'
  const body = init.body ? JSON.parse(init.body as string) : null
  calls.push({ method, body })
  const outcome = fate(method)
  if (outcome === 'offline') throw new TypeError('Failed to fetch')
  if (outcome && outcome !== 'drop') return answer(outcome.status, outcome.body)

  const id = path.split('/')[3]
  let result
  if (method === 'POST') {
    if (!rows.has(body.id)) rows.set(body.id, { ...body, revision: 1 })
    result = answer(201, { project: summary(rows.get(body.id)!) })
  } else {
    const row = rows.get(id)
    if (!row) result = answer(404, { code: 'not_found', error: 'Gone' })
    else if (method === 'GET') result = answer(200, { project: { ...summary(row), source: row.source, state: row.state } })
    else if (row.revision !== body.revision) result = answer(409, { code: 'conflict', error: 'Changed' })
    else {
      const { revision: _revision, ...change } = body
      Object.assign(row, change, { revision: row.revision + 1 })
      result = answer(200, { project: summary(row) })
    }
  }
  if (outcome === 'drop') throw new TypeError('Failed to fetch')
  return result
}

const LAYERS = { groups: 1, paths: 1, shapes: 0, total: 2, hasText: false, viewBox: { width: 10, height: 10 } }
const SVG = '<svg viewBox="0 0 10 10"><path d="M0 0h1"/></svg>'
const editor = () => useEditorStore.getState()
const upload = (name = 'Acme.svg', svg = SVG) => editor().setSvgSource(svg, name, LAYERS)
const status = () => useProjectSession.getState().status
const only = () => [...rows.values()][0]
const settle = async (ms = 1300) => { await jest.advanceTimersByTimeAsync(ms) }

beforeEach(() => {
  jest.useFakeTimers()
  rows = new Map()
  calls = []
  fate = () => null
  Object.assign(globalThis, {
    fetch: jest.fn(api),
    document: Object.assign(new EventTarget(), { visibilityState: 'visible' }),
    window: Object.assign(new EventTarget(), { location: { pathname: '/other', href: 'http://x/other' } }),
  })
  resetProjectSession()
  editor().clearSvg()
  stop = startAutosave()
})
afterEach(() => { stop(); resetProjectSession(); jest.useRealTimers() })

test('a project is created by the first style, not by the upload', async () => {
  setProjectUser('u1')
  upload()
  await settle()
  expect(calls).toHaveLength(0)
  editor().setActivePreset('draw-on')
  expect(status()).toBe('saving')
  await settle()
  expect(status()).toBe('saved')
  expect(only()).toMatchObject({ name: 'Acme', revision: 1 })
  expect(unpackSource(only().source)).toBe(SVG)
})

test('later saves send only what changed, and quick changes become one save', async () => {
  setProjectUser('u1')
  upload()
  editor().setActivePreset('draw-on')
  await settle()
  editor().updateParam('speed', 2)
  editor().updateParam('speed', 3)
  await settle()
  expect(calls).toHaveLength(2)
  expect(Object.keys(calls[1].body!).sort()).toEqual(['revision', 'state'])
  expect(only().state).toMatchObject({ params: { speed: 3 } })
})

test('a change made while a save is running is saved after it', async () => {
  setProjectUser('u1')
  upload()
  editor().setActivePreset('draw-on')
  const saving = settle(1200)
  editor().updateParam('speed', 4)
  await saving
  await settle(3000)
  expect(only().state).toMatchObject({ params: { speed: 4 } })
  expect(status()).toBe('saved')
})

test('work begun before signing in becomes a project afterwards', async () => {
  setProjectUser(null)
  upload()
  editor().setActivePreset('draw-on')
  await settle()
  expect(status()).toBe('signed_out')
  expect(calls).toHaveLength(0)
  setProjectUser('u1')
  await settle()
  expect(status()).toBe('saved')
})

test.each([EXAMPLE_FILE_NAME, 'Rocket sample.svg'])('our own artwork, %s, is not saved until it is renamed', async (fileName) => {
  setProjectUser('u1')
  upload(fileName)
  editor().setActivePreset('draw-on')
  await settle()
  expect(status()).toBe('example')
  expect(rows.size).toBe(0)
  useEditorStore.setState({ svgFileName: 'My logo' })
  await settle()
  expect(only().name).toBe('My logo')
})

test('an offline save is tried again until it lands', async () => {
  setProjectUser('u1')
  fate = () => 'offline'
  upload()
  editor().setActivePreset('draw-on')
  await settle()
  expect(status()).toBe('retrying')
  fate = () => null
  await settle(3100)
  // The first attempt might have been stored, so the work is sent once more.
  await settle()
  expect(status()).toBe('saved')
})

test('a create whose answer was lost makes one project, with the newest work', async () => {
  setProjectUser('u1')
  fate = () => 'drop'
  upload()
  editor().setActivePreset('draw-on')
  await settle()
  editor().updateParam('speed', 2)
  fate = () => null
  await settle(3100)
  await settle()
  expect(rows.size).toBe(1)
  expect(only().state).toMatchObject({ params: { speed: 2 } })
  expect(status()).toBe('saved')
})

test('a save whose answer was lost is not mistaken for a conflict', async () => {
  setProjectUser('u1')
  upload()
  editor().setActivePreset('draw-on')
  await settle()
  editor().updateParam('speed', 2)
  fate = () => 'drop'
  await settle()
  fate = () => null
  await settle(3100)
  expect(status()).toBe('saved')
  expect(only().revision).toBe(2)
})

describe('when the project changed somewhere else', () => {
  beforeEach(async () => {
    setProjectUser('u1')
    upload()
    editor().setActivePreset('draw-on')
    await settle()
    const row = only()
    Object.assign(row, { revision: 5, state: { ...(row.state as object), params: { ...DEFAULT_PARAMS, speed: 0.5 } } })
    editor().updateParam('speed', 2)
    await settle()
  })

  test('nothing is overwritten without asking', () => {
    expect(useProjectSession.getState()).toMatchObject({ status: 'blocked', problem: { code: 'conflict' } })
    expect(only().revision).toBe(5)
  })
  test('keeping this version replaces the other', async () => {
    await resolveConflict('mine')
    await settle()
    expect(only()).toMatchObject({ revision: 6, state: { params: { speed: 2 } } })
    expect(status()).toBe('saved')
  })
  test('opening the other brings it into the editor', async () => {
    await resolveConflict('theirs')
    expect(editor().params.speed).toBe(0.5)
    await settle()
    expect(only().revision).toBe(5)
    expect(status()).toBe('saved')
  })
})

test('a full account is told, and saving resumes once there is room', async () => {
  setProjectUser('u1')
  fate = () => ({ status: 403, body: { code: 'project_limit', error: 'Free accounts keep 3 projects.' } })
  upload()
  editor().setActivePreset('draw-on')
  await settle()
  expect(useProjectSession.getState()).toMatchObject({ status: 'blocked', problem: { code: 'project_limit' } })
  editor().updateParam('speed', 2)
  await settle()
  expect(calls).toHaveLength(1)
  fate = () => null
  window.dispatchEvent(new Event('focus'))
  await settle()
  expect(status()).toBe('saved')
})

test('another file is another project, and undoing the upload returns to the first', async () => {
  setProjectUser('u1')
  upload()
  editor().setActivePreset('draw-on')
  await settle()
  const first = useProjectSession.getState().projectId
  upload('Beta.svg', SVG.replace('h1', 'h2'))
  editor().setActivePreset('wiggle')
  await settle()
  expect(rows.size).toBe(2)
  useEditorStore.temporal.getState().undo()
  useEditorStore.temporal.getState().undo()
  expect(useProjectSession.getState().projectId).toBe(first)
})

test('opening waits for the sign-in state, then loads without saving again', async () => {
  rows.set('p1', { id: 'p1', name: 'Acme', source: '', state: null, revision: 3 })
  const { packSource } = await import('@/lib/projects/client')
  rows.get('p1')!.source = packSource(SVG)
  rows.get('p1')!.state = {
    version: 1, svgLayers: LAYERS, artworkId: 'a:b', activePresetId: 'wiggle', customAnimationPlan: null,
    params: DEFAULT_PARAMS, format: 'svg', isFragmented: false,
  }
  await openProject('p1')
  expect(calls).toHaveLength(0)
  setProjectUser('u1')
  await settle()
  expect(editor()).toMatchObject({ svgSource: SVG, svgFileName: 'Acme', activePresetId: 'wiggle' })
  expect(useProjectSession.getState()).toMatchObject({ status: 'saved', projectId: 'p1', opening: null })
  expect(calls).toHaveLength(1)
})

test('the address follows the project, and starting anew clears it', async () => {
  const location = { pathname: '/editor', href: 'http://x/editor?project=nope' }
  Object.assign(window, { location, history: { replaceState: (_s: unknown, _t: string, url: URL) => { location.href = String(url) } } })
  setProjectUser('u1')
  await openProject('nope')
  expect(location.href).toBe('http://x/editor?project=nope')
  closeProject()
  expect(location.href).toBe('http://x/editor')
})

test('a project that is gone says so', async () => {
  setProjectUser('u1')
  await openProject('nope')
  expect(useProjectSession.getState().opening?.error?.code).toBe('not_found')
  closeProject()
  expect(useProjectSession.getState().opening).toBeNull()
})

test('a reload carries on with the same project', async () => {
  setProjectUser('u1')
  upload()
  editor().setActivePreset('draw-on')
  await settle()
  editor().updateParam('speed', 2)
  const project = draftProject()
  expect(project).toMatchObject({ clean: false, revision: 1 })
  resetProjectSession()
  adoptDraftProject(project)
  setProjectUser('u1')
  await settle()
  expect(rows.size).toBe(1)
  expect(only()).toMatchObject({ revision: 2, state: { params: { speed: 2 } } })
})

test('artwork from one account is never saved into another', async () => {
  setProjectUser('u1')
  upload()
  editor().setActivePreset('draw-on')
  await settle()
  setProjectUser('u2')
  editor().updateParam('speed', 2)
  await settle()
  expect(useProjectSession.getState()).toMatchObject({ status: 'blocked', problem: { code: 'other_account' } })
  expect(calls).toHaveLength(1)
})

test('leaving the page saves at once', async () => {
  setProjectUser('u1')
  upload()
  editor().setActivePreset('draw-on')
  await flushProject()
  expect(rows.size).toBe(1)
})

test('when a project was edited', () => {
  const now = new Date('2026-12-26T12:00:00Z').getTime()
  const ago = (seconds: number) => whenEdited(new Date(now - seconds * 1000).toISOString(), now)
  expect(ago(5)).toBe('just now')
  expect(ago(120)).toBe('2 minutes ago')
  expect(ago(7200)).toBe('2 hours ago')
  expect(ago(86400)).toBe('yesterday')
  expect(ago(30 * 86400)).toBe('26 Nov')
})

const styled = async (name: string, preset = 'draw-on') => {
  upload(name, SVG.replace('h1', `h${name.length}`))
  editor().setActivePreset(preset)
  await settle()
}
const named = (name: string) => [...rows.values()].filter(row => row.name === name)

test('a background, padding or colour change is saved', async () => {
  setProjectUser('u1')
  await styled('Acme.svg')
  editor().updateArtwork({ background: '#ff0000' })
  expect(status()).toBe('saving')
  await settle()
  expect(only().state).toMatchObject({ artwork: { background: '#ff0000' } })
})

test('the same file opened again does not replace the project made from it', async () => {
  setProjectUser('u1')
  await styled('Acme.svg')
  startAfresh(editor().artworkId!)
  await styled('Acme.svg', 'bounce-in')
  expect(named('Acme').map(row => (row.state as { activePresetId: string }).activePresetId)).toEqual(['draw-on', 'bounce-in'])
})

test('opening another file does not drop a change that is still waiting', async () => {
  setProjectUser('u1')
  await styled('Acme.svg')
  editor().updateParam('speed', 3)
  await styled('Other one.svg')
  expect(named('Acme')[0].state).toMatchObject({ params: { speed: 3 } })
  expect(named('Other one')).toHaveLength(1)
})

test('a change made offline is sent later, also after another file was opened', async () => {
  setProjectUser('u1')
  await styled('Acme.svg')
  fate = () => 'offline'
  editor().updateParam('speed', 3)
  await settle(5000)
  await styled('Other one.svg')
  fate = () => null
  await settle(130_000)
  expect(named('Acme')[0].state).toMatchObject({ params: { speed: 3 } })
  expect(named('Other one')).toHaveLength(1)
  expect(status()).toBe('saved')
})

test('one person’s unsaved work is not saved into the next person’s account', async () => {
  setProjectUser('u1')
  fate = () => ({ status: 403, body: { code: 'project_limit', error: 'Full' } })
  await styled('Acme.svg')
  expect(status()).toBe('blocked')
  fate = () => null
  calls = []
  setProjectUser(null)
  setProjectUser('u2')
  window.dispatchEvent(new Event('focus'))
  await settle(5000)
  expect(calls).toHaveLength(0)
  expect(useProjectSession.getState().problem?.code).toBe('other_account')
})

test('a project over the limit can be saved again once the plan allows it', async () => {
  setProjectUser('u1')
  await styled('Acme.svg')
  fate = method => (method === 'PATCH' ? { status: 403, body: { code: 'read_only', error: 'Over' } } : null)
  editor().updateParam('speed', 3)
  await settle()
  expect(status()).toBe('blocked')
  fate = () => null
  window.dispatchEvent(new Event('focus'))
  await settle()
  expect(status()).toBe('saved')
})

test('opening a project says so when the sign-in state never arrives', async () => {
  void openProject('p1')
  await settle(11_000)
  expect(useProjectSession.getState().opening?.error).toBeNull()
  await settle(2000)
  expect(useProjectSession.getState().opening?.error?.code).toBe('offline')
})

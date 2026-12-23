/**
 * Keeps the artwork when the page goes away and comes back.
 *
 * Signing in with Google and paying on Polar both leave the site, and the
 * editor holds everything in memory, so people returned from paying to an
 * empty canvas. The draft goes to sessionStorage: it never leaves the browser,
 * and it is gone when the tab closes.
 */
import { DEFAULT_PARAMS } from '@/types'
import type { EditorState } from '@/types'
import { useEditorStore } from '@/lib/store/editor'

const KEY = 'rf-draft-v1'

const FIELDS = [
  'svgSource', 'svgFileName', 'svgLayers', 'artworkId', 'activePresetId',
  'customAnimationPlan', 'params', 'format', 'isFragmented',
] as const
type Draft = Pick<EditorState, (typeof FIELDS)[number]>

/** Writes the current artwork, or clears the draft when there is none. */
export function saveDraft(): void {
  try {
    const state = useEditorStore.getState()
    if (!state.svgSource) { sessionStorage.removeItem(KEY); return }
    const draft = Object.fromEntries(FIELDS.map(field => [field, state[field]]))
    sessionStorage.setItem(KEY, JSON.stringify(draft))
  } catch {
    // Over the browser's quota (a very large SVG) or storage is blocked. An
    // older draft would bring back the wrong artwork, so drop it.
    try { sessionStorage.removeItem(KEY) } catch { /* nothing to clear */ }
  }
}

/** Puts a saved draft back. Returns whether there was one. */
export function restoreDraft(): boolean {
  try {
    if (useEditorStore.getState().svgSource) return false
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return false
    const draft = JSON.parse(raw) as Draft
    if (typeof draft.svgSource !== 'string' || !draft.svgLayers) return false
    useEditorStore.setState({ ...draft, params: { ...DEFAULT_PARAMS, ...draft.params } })
    // The restored artwork is the starting point; undo must not empty it.
    useEditorStore.temporal.getState().clear()
    return true
  } catch {
    return false
  }
}

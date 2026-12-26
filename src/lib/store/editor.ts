/**
 * Editor Store — Zustand
 *
 * Single source of truth for the editor UI. React components
 * subscribe to slices they need; unrelated renders are skipped.
 */

import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import { temporal } from 'zundo'
import type { ArtworkSettings, EditorState, AnimParams, ExportFormat, SvgLayerInfo } from '@/types'
import { DEFAULT_ARTWORK, DEFAULT_PARAMS } from '@/types'
import { fragmentSvg } from '@/lib/svg/fragment'
import { extractLayerInfo, normalizeSvgElement } from '@/lib/svg/sanitize'
import type { AnimationPlan } from '@/lib/custom-animation/schema'
import type { Look } from '@/lib/custom-animation/ai-reply'
import { artworkIdFor } from '@/lib/billing/export-rules'

// ── Actions ───────────────────────────────────────────────────

interface EditorActions {
  /** Store a sanitized SVG source string after successful upload */
  setSvgSource: (source: string, fileName: string, layers: SvgLayerInfo) => void
  /** Replace the loaded SVG with a regrouped copy of the same artwork */
  setGroupedSource: (source: string, layers: SvgLayerInfo) => void
  /** Clear the current SVG and reset the editor */
  clearSvg: () => void
  /** Set the active preset */
  setActivePreset: (id: string | null) => void
  /** Apply a schema-validated custom animation plan */
  setCustomAnimationPlan: (plan: AnimationPlan | null) => void
  /** Changes motion, settings and artwork together, as one step to undo */
  applyLook: (look: Look) => void
  /** Update a single animation parameter */
  updateParam: <K extends keyof AnimParams>(key: K, value: AnimParams[K]) => void
  /** Replace all params at once (e.g. on preset change) */
  resetParams: () => void
  /** Change the background, padding or colours */
  updateArtwork: (change: Partial<ArtworkSettings>) => void
  /** Note which colours the file has, for the panel to list */
  setArtworkColors: (colors: string[]) => void
  /** Set export format */
  setFormat: (format: ExportFormat) => void
  /** Toggle play/pause */
  setPlaying: (playing: boolean) => void
  /** Update export progress state */
  setExportState: (state: Partial<EditorState['export']>) => void
  /** Update the canvas zoom level (for display in the UI) */
  setZoom: (zoom: number) => void
  /** Reset zoom to 100 % and signal PreviewStage to reset pan offset */
  resetView: () => void
  /** Hard-restart the current animation from frame 0 */
  restartAnimation: () => void
  /** Toggle the persistent pan (hand) mode */
  setPanMode: (isPanMode: boolean) => void
  /** Set whether the loaded SVG has meaningful <g> groups */
  setSvgHasGroups: (hasGroups: boolean) => void
  /**
   * Fragment the current SVG into individually animatable elements.
   * Splits compound paths and promotes nested groups to the top level.
   */
  fragmentElements: () => void
}

// ── Initial state ─────────────────────────────────────────────

const INITIAL_STATE: EditorState = {
  svgSource: null,
  svgFileName: '',
  svgLayers: null,
  artworkId: null,
  activePresetId: null,
  customAnimationPlan: null,
  params: DEFAULT_PARAMS,
  artwork: DEFAULT_ARTWORK,
  artworkColors: [],
  format: 'gif',
  isPlaying: false,
  isFragmented: false,
  zoom: 1,
  viewResetTick: 0,
  restartTick: 0,
  isPanMode: false,
  svgHasGroups: true, // optimistic default; computed after each SVG is injected
  export: {
    isRunning: false,
    progress: 0,
    error: null,
  },
}

// ── Store ─────────────────────────────────────────────────────

export const useEditorStore = create<EditorState & EditorActions>()(
  devtools(
    temporal(
    (set, get) => ({

      ...INITIAL_STATE,

      setSvgSource: (source, fileName, layers) =>
        set({
          svgSource: source,
          svgFileName: fileName,
          svgLayers: layers,
          artworkId: artworkIdFor(source, fileName),
          artwork: DEFAULT_ARTWORK,
          isFragmented: false,
          svgHasGroups: true,
          activePresetId: null,
          customAnimationPlan: null,
        }, false, 'setSvgSource'),

      setGroupedSource: (source, layers) =>
        set({
          svgSource: source,
          svgLayers: layers,
          isFragmented: false,
          svgHasGroups: true,
          // A preset plays on any grouping. A plan names parts that have now moved.
          customAnimationPlan: null,
        }, false, 'setGroupedSource'),

      clearSvg: () =>
        set({ ...INITIAL_STATE }, false, 'clearSvg'),

      setActivePreset: (id) =>
        set({ activePresetId: id, ...(id ? { customAnimationPlan: null } : {}) }, false, 'setActivePreset'),

      setCustomAnimationPlan: (plan) =>
        set({ customAnimationPlan: plan, ...(plan ? { activePresetId: null } : {}) }, false, 'setCustomAnimationPlan'),

      applyLook: ({ activePresetId, customAnimationPlan, params, artwork }) =>
        set({ activePresetId, customAnimationPlan, params, artwork }, false, 'applyLook'),

      updateParam: (key, value) =>
        set(
          (s) => ({ params: { ...s.params, [key]: value } }),
          false,
          `updateParam/${key}`
        ),

      resetParams: () =>
        set({ params: DEFAULT_PARAMS }, false, 'resetParams'),

      updateArtwork: (change) =>
        set((s) => ({ artwork: { ...s.artwork, ...change } }), false, 'updateArtwork'),

      setArtworkColors: (artworkColors) =>
        set({ artworkColors }, false, 'setArtworkColors'),

      setFormat: (format) =>
        set({ format }, false, 'setFormat'),

      setPlaying: (isPlaying) =>
        set({ isPlaying }, false, 'setPlaying'),

      setExportState: (exportState) =>
        set(
          (s) => ({ export: { ...s.export, ...exportState } }),
          false,
          'setExportState'
        ),

      setZoom: (zoom) => set({ zoom }, false, 'setZoom'),

      resetView: () =>
        set(s => ({ zoom: 1, viewResetTick: s.viewResetTick + 1 }), false, 'resetView'),

      restartAnimation: () =>
        set(s => ({ restartTick: s.restartTick + 1 }), false, 'restartAnimation'),

      setPanMode: (isPanMode) => set({ isPanMode }, false, 'setPanMode'),

      setSvgHasGroups: (hasGroups) => set({ svgHasGroups: hasGroups }, false, 'setSvgHasGroups'),

      fragmentElements: () => {
        const { svgSource } = get()
        if (!svgSource) return

        const result = fragmentSvg(svgSource)

        // Re-extract layer info from the fragmented SVG so the panel updates
        try {
          const doc = new DOMParser().parseFromString(result.svg, 'image/svg+xml')
          const svgEl = doc.querySelector('svg') as SVGSVGElement | null
          if (svgEl) {
            normalizeSvgElement(svgEl)
            const layers = extractLayerInfo(svgEl)
            set(
              { svgSource: result.svg, svgLayers: layers, isFragmented: true, activePresetId: null, customAnimationPlan: null },
              false,
              'fragmentElements'
            )
            return
          }
        } catch { /* fall through */ }

        set({ svgSource: result.svg, isFragmented: true, activePresetId: null, customAnimationPlan: null }, false, 'fragmentElements')
      },
    }),
    {
      // Only track undo-relevant state slices — skip ephemeral/UI state
      // so that zoom changes and export progress don't pollute the history.
      partialize: (state) => ({
        svgSource:     state.svgSource,
        svgFileName:   state.svgFileName,
        svgLayers:     state.svgLayers,
        artworkId:     state.artworkId,
        activePresetId: state.activePresetId,
        customAnimationPlan: state.customAnimationPlan,
        params:        state.params,
        artwork:       state.artwork,
        isFragmented:  state.isFragmented,
      }),
      // Limit history to 40 steps to keep memory bounded
      limit: 40,
      // Record a step only when tracked state really changed. zundo records
      // every set() by default, so ephemeral updates (playback, export state)
      // pushed identical snapshots and one preset change took six Cmd+Z
      // presses to undo. Params is compared by value; the rest by reference,
      // which keeps a multi-MB svgSource out of any deep comparison.
      equality: (past, current) =>
        past.svgSource === current.svgSource &&
        past.svgFileName === current.svgFileName &&
        past.svgLayers === current.svgLayers &&
        past.artworkId === current.artworkId &&
        past.activePresetId === current.activePresetId &&
        past.customAnimationPlan === current.customAnimationPlan &&
        past.isFragmented === current.isFragmented &&
        past.artwork === current.artwork &&
        sameParams(past.params, current.params),
    }),
    {
      name: 'reframe-editor',
      // Only activate when the Redux DevTools browser extension is actually installed.
      // Without this guard Zustand logs a noisy console warning in every dev session.
      enabled:
        process.env.NODE_ENV !== 'production' &&
        typeof window !== 'undefined' &&
        !!(window as unknown as Record<string, unknown>)['__REDUX_DEVTOOLS_EXTENSION__'],
    }
  )
)

// ── Temporal (undo/redo) helpers ──────────────────────────────

function sameParams(a: AnimParams, b: AnimParams): boolean {
  if (a === b) return true
  const keys = Object.keys(a) as (keyof AnimParams)[]
  return keys.length === Object.keys(b).length && keys.every(k => a[k] === b[k])
}
// Call directly from event handlers (outside React render).
export const undoEditor = () => useEditorStore.temporal.getState().undo()
export const redoEditor = () => useEditorStore.temporal.getState().redo()

let settling: ReturnType<typeof setTimeout> | undefined
/**
 * Changes the artwork while a colour is being picked. The picker reports every
 * shade it passes, so only the first is a step to undo until it rests.
 */
export function updateArtworkLive(change: Partial<ArtworkSettings>): void {
  const history = useEditorStore.temporal.getState()
  useEditorStore.getState().updateArtwork(change)
  history.pause()
  clearTimeout(settling)
  settling = setTimeout(history.resume, 500)
}

// ── Selectors (memoised for performance) ──────────────────────

export const selectSvgReady = (s: EditorState) => s.svgSource !== null
export const selectCanExport = (s: EditorState) =>
  s.svgSource !== null && (s.activePresetId !== null || s.customAnimationPlan !== null) && !s.export.isRunning

/** Playback (play / restart / Space) requires both an SVG and an animation.
 *  Pressing play with no animation produced no motion, which read as a broken
 *  button — so we disable the control until there's something to animate. */
export const selectCanPlay = (s: EditorState) =>
  s.svgSource !== null && (s.activePresetId !== null || s.customAnimationPlan !== null)

// ── Live SVG element ref ───────────────────────────────────────
// A module-level mutable ref to the live, animated SVG element rendered inside
// PreviewStage. DOM nodes are not serialisable so they must not live in Zustand;
// this pattern keeps the ref accessible to export utilities without an
// imperative DOM query (.rf-preview-container svg class selector).
//
// PreviewStage writes to liveSvgRef.current after each inject.
// Export utilities (runExport, TopBar, ExportPanel) read from it.
export const liveSvgRef: { current: SVGSVGElement | null } = { current: null }

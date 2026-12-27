import type { Look } from '@/lib/custom-animation/ai-reply'
import { closeProject } from '@/lib/projects/session'
import { sampleFileName, type Sample } from '@/lib/start/samples'
import { useAiStore } from '@/lib/store/ai'
import { clearDraft, saveDraft } from '@/lib/store/draft'
import { useEditorStore } from '@/lib/store/editor'
import { clearIncoming } from '@/lib/store/incoming-file'
import { extractLayerInfo, normalizeSvgElement } from '@/lib/svg/sanitize'

/** Empties the editor, so nothing from before shows while new artwork loads. */
export function clearEditor() {
  clearDraft()
  clearIncoming()
  closeProject()
  // Versions and chosen parts belong to the artwork that is going away.
  useAiStore.getState().reset()
  useEditorStore.getState().clearSvg()
}

/** Puts a sample in the editor, already playing. The caller then goes there. */
export function loadSample(sample: Pick<Sample, 'name' | 'source'>, look: Look) {
  const svg = new DOMParser().parseFromString(sample.source, 'image/svg+xml').querySelector('svg')!
  normalizeSvgElement(svg)
  clearEditor()
  const editor = useEditorStore.getState()
  editor.setSvgSource(new XMLSerializer().serializeToString(svg), sampleFileName(sample), extractLayerInfo(svg))
  editor.applyLook(look)
  editor.setPlaying(true)
  // The sample is the starting point; undo must not empty it.
  useEditorStore.temporal.getState().clear()
  // After a release, a page that was already open loads the editor from scratch.
  saveDraft()
}

/** Fetches the editor's code early, once someone looks about to open it. */
export const warmEditor = () => { void import('@/components/editor/EditorLayout') }

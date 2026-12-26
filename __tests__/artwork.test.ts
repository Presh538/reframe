/** Colours, background and padding laid over the artwork. */
import { ProjectStateSchema } from '@/lib/projects/format'
import { updateArtworkLive, useEditorStore, undoEditor } from '@/lib/store/editor'
import { listColors, padFrame, parseHex, parseRgb } from '@/lib/svg/artwork'
import { DEFAULT_ARTWORK, DEFAULT_PARAMS } from '@/types'

const LAYERS = { groups: 0, paths: 1, shapes: 0, total: 1, hasText: false, viewBox: { width: 10, height: 10 } }
const editor = () => useEditorStore.getState()

test('reads hex codes the way people paste them', () => {
  expect(['#ABC', 'd06523', ' #D06523 '].map(parseHex)).toEqual(['#aabbcc', '#d06523', '#d06523'])
  expect(['', '#12', 'red', '#12345g', '#12345678'].map(parseHex)).toEqual([null, null, null, null, null])
})

test('keeps transparency apart from the colour, and skips what cannot be seen', () => {
  expect(parseRgb('rgb(208, 101, 35)')).toEqual({ color: '#d06523', alpha: 1 })
  expect(parseRgb('rgba(0, 0, 0, 0.5)')).toEqual({ color: '#000000', alpha: 0.5 })
  expect(['none', 'rgba(0, 0, 0, 0)', 'url("#a")'].map(parseRgb)).toEqual([null, null, null])
})

test('lists each colour once, most used first', () => {
  expect(listColors(['#000000', '#ffffff', '#ffffff'].map(color => ({ color })))).toEqual(['#ffffff', '#000000'])
})

test('padding is the same on every side and stays on whole units', () => {
  expect(padFrame({ x: 0, y: 0, width: 200, height: 100 }, 10)).toEqual({ x: -20, y: -20, width: 240, height: 140 })
  expect(padFrame({ x: 5, y: 5, width: 24, height: 24 }, 0)).toEqual({ x: 5, y: 5, width: 24, height: 24 })
  for (let p = 0; p <= 50; p++) expect(Number.isInteger(padFrame({ x: 0, y: 0, width: 24, height: 24 }, p).width)).toBe(true)
})

test('a new file starts without the last one’s settings, and grouping keeps them', () => {
  editor().setSvgSource('<svg/>', 'a.svg', LAYERS)
  editor().updateArtwork({ background: '#ffffff', padding: 10 })
  editor().setGroupedSource('<svg><g/></svg>', LAYERS)
  expect(editor().artwork).toMatchObject({ background: '#ffffff', padding: 10 })
  editor().setSvgSource('<svg/>', 'b.svg', LAYERS)
  expect(editor().artwork).toEqual(DEFAULT_ARTWORK)
})

test('picking a colour is one step to undo, however many shades it passes', () => {
  jest.useFakeTimers()
  editor().updateArtwork({ background: '#111111' })
  for (const background of ['#222222', '#333333', '#444444']) updateArtworkLive({ background })
  jest.advanceTimersByTime(600)
  updateArtworkLive({ background: '#555555' })
  jest.advanceTimersByTime(600)
  undoEditor()
  expect(editor().artwork.background).toBe('#444444')
  undoEditor()
  expect(editor().artwork.background).toBe('#111111')
  jest.useRealTimers()
})

describe('saved projects', () => {
  const state = {
    version: 1, svgLayers: LAYERS, artworkId: null, activePresetId: 'draw-on', customAnimationPlan: null,
    params: DEFAULT_PARAMS, format: 'gif', isFragmented: false,
  }
  const accepts = (artwork: unknown) => ProjectStateSchema.safeParse({ ...state, artwork }).success

  test('older ones have no artwork settings and still open', () => {
    expect(ProjectStateSchema.safeParse(state).success).toBe(true)
  })
  test('only colours and sizes the editor can make are stored', () => {
    expect(accepts({ background: '#ffffff', padding: 20, colors: { '#000000': '#d06523' } })).toBe(true)
    expect(accepts({ background: 'red;}', padding: 20, colors: {} })).toBe(false)
    expect(accepts({ background: null, padding: 51, colors: {} })).toBe(false)
    expect(accepts({ background: null, padding: 0, colors: { '#000000': 'url(x)' } })).toBe(false)
  })
})

import { getPresetsByCategory } from '@/lib/presets'
import { STYLE_ART } from '@/lib/start/style-art'

test('every UI style has a drawing of its own, and no drawing is left over', () => {
  expect(Object.keys(STYLE_ART).sort()).toEqual(getPresetsByCategory('UI').map(preset => preset.id).sort())
})

describe.each(Object.entries(STYLE_ART))('the drawing for %s', (_, { source }) => {
  test('has groups, or the editor would sort it into its own', () => {
    expect(source).toMatch(/<g\b/)
  })

  test('uses nothing an export would lose', () => {
    expect(source).not.toMatch(/<(text|image|use|clipPath|mask|filter|pattern)\b/)
  })

  test('names every gradient it uses, with names the sanitiser leaves alone', () => {
    const ids = [...source.matchAll(/\bid="([^"]+)"/g)].map(match => match[1])
    expect(new Set(ids).size).toBe(ids.length)
    for (const [, used] of source.matchAll(/url\(#([^)]+)\)/g)) expect(ids).toContain(used)
    expect(ids.filter(id => /^(body|head|title|images|links|forms|scripts|style|name|method|action|target|dir|lang|hidden)$/.test(id))).toEqual([])
  })
})

test('the tick keeps its fills free of outlines, which the style adds to shapes that name none', () => {
  const shapes = STYLE_ART['checkmark-draw'].source.match(/<(path|circle|rect|ellipse)\b[^>]*>/g)!
  expect(shapes.every(shape => shape.includes(' stroke="'))).toBe(true)
})

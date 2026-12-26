import { readFileSync } from 'node:fs'
import { PRESETS } from '../src/lib/presets'

const icons = readFileSync('src/components/editor/PresetIcon.tsx', 'utf8')
const css = readFileSync('src/components/editor/PresetIcon.module.css', 'utf8')

describe('preset icons', () => {
  test.each(PRESETS.map(p => p.id))('%s has its own icon that moves on hover', id => {
    const start = icons.indexOf(`\n  '${id}': `)
    expect(start).toBeGreaterThan(-1)
    // Up to the next icon, or the end of the list.
    const icon = icons.slice(start + 1).split(/\n  '|\n}\n/)[0]
    const motions = [...icon.matchAll(/m\.(\w+)/g)].map(match => match[1])
    expect(motions.length).toBeGreaterThan(0)
    for (const motion of motions) {
      expect(css).toContain(`:is(:hover, :focus-visible) .${motion} {`)
      expect(css).toContain(`@keyframes ${motion} {`)
    }
  })

  test('no two presets share an icon', () => {
    const glyphs = [...icons.matchAll(/^  '[\w-]+': \[(\w+),/gm)].map(match => match[1])
    expect(glyphs).toHaveLength(PRESETS.length)
    expect(new Set(glyphs).size).toBe(glyphs.length)
  })
})

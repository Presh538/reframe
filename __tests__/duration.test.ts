import { applyAnimationPlan } from '../src/lib/custom-animation/apply'
import { easingPath, easingPoints } from '../src/lib/easing-curve'
import { PRESETS } from '../src/lib/presets'
import { computeSequenceDuration } from '../src/lib/svg/animate'
import { DEFAULT_PARAMS, EASING_CSS, type AnimParams, type EasingType } from '../src/types'

/** Just enough of an SVG for the presets to run on: nine paths and their attributes. */
class FakeNode {
  attributes = new Map<string, string>()
  style: Record<string, unknown> = { setProperty: () => {} }
  children: FakeNode[] = []
  firstChild = null
  textContent = ''
  viewBox = { baseVal: { x: 0, y: 0, width: 90, height: 10 } }
  constructor(public tagName: string) {}
  getAttribute(name: string) { return this.attributes.get(name) ?? null }
  setAttribute(name: string, value: string) { this.attributes.set(name, value) }
  hasAttribute(name: string) { return this.attributes.has(name) }
  removeAttribute(name: string) { this.attributes.delete(name) }
  appendChild(node: FakeNode) { this.children.push(node); return node }
  insertBefore(node: FakeNode) { return this.appendChild(node) }
  getBBox() { return { x: 0, y: 0, width: 8, height: 8 } }
  getBoundingClientRect() { return { left: 0, top: 0, width: 8, height: 8 } }
  getTotalLength() { return 32 }
  closest() { return null }
  matches() { return false }
  all(): FakeNode[] { return this.children.flatMap(child => [child, ...child.all()]) }
  querySelectorAll(selector: string) {
    const wanted = selector.split(',').map(part => part.trim())
    return this.all().filter(node => wanted.some(part => {
      const [, tag, name, value] = part.match(/^([\w]*)(?:\[([\w-]+)(?:="([^"]*)")?\])?$/) ?? []
      return (!tag || node.tagName === tag) && (!name || (node.hasAttribute(name) && (value === undefined || node.getAttribute(name) === value))) && !!(tag || name)
    }))
  }
  querySelector(selector: string) { return this.querySelectorAll(selector)[0] ?? null }
}

beforeAll(() => Object.assign(globalThis, {
  document: { createElementNS: (_: string, tag: string) => new FakeNode(tag) },
  getComputedStyle: () => ({ fillOpacity: '1', stroke: 'none', fill: 'rgb(0, 0, 0)', strokeWidth: '0' }),
}))

function artwork(): SVGSVGElement {
  const svg = new FakeNode('svg')
  for (let i = 0; i < 9; i++) svg.appendChild(new FakeNode('path')).setAttribute('data-rf-node', `rf-node-${i}`)
  return svg as unknown as SVGSVGElement
}

const seconds = (animate: (svg: SVGSVGElement, p: AnimParams) => void, params: Partial<AnimParams>) => {
  const svg = artwork()
  animate(svg, { ...DEFAULT_PARAMS, ...params })
  return computeSequenceDuration(svg) / 1000
}

describe('duration follows the speed, gaps between parts included', () => {
  test.each(PRESETS.map(p => [p.id, p] as const))('%s', (_, preset) => {
    const normal = seconds(preset.apply, {})
    expect(normal).toBeGreaterThan(0.1)
    expect(seconds(preset.apply, { speed: 2 })).toBeCloseTo(normal / 2, 1)
    expect(seconds(preset.apply, { speed: 0.5, delay: 1 })).toBeCloseTo(normal * 2 + 1, 1)
  })

  test('an animation from a prompt', () => {
    const track = (id: number, delay: number) => ({
      targetId: `rf-node-${id}`, origin: { x: 0.5, y: 0.5 }, delay, easing: 'ease' as const,
      keyframes: [{ offset: 0, opacity: 0 }, { offset: 1, opacity: 1 }],
    })
    const animate = (svg: SVGSVGElement, p: AnimParams) =>
      void applyAnimationPlan(svg, { version: 1, name: 'Test', duration: 1, tracks: [track(0, 0), track(1, 3)] }, p)
    expect(seconds(animate, {})).toBeCloseTo(4)
    expect(seconds(animate, { speed: 2 })).toBeCloseTo(2)
  })
})

test('every easing has a curve that can be drawn', () => {
  for (const id of Object.keys(EASING_CSS) as EasingType[]) {
    expect(easingPoints(id)).toHaveLength(4)
    expect(easingPath(id, 0, 10, 10, 0)).toMatch(/^M0,10 C[-\d., ]+ 10,0$/)
  }
})

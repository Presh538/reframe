import { adjustEnergy, buildLook, keepHandChanges, sameLook, tidyKeyframes, type AiReply, type Look } from '@/lib/custom-animation/ai-reply'
import { AnimationPlanSchema, type AnimationPlan, type SceneManifest, type SceneNode } from '@/lib/custom-animation/schema'
import { describeRequest, RequestSchema } from '@/lib/custom-animation/ai-prompt'
import { cycleKeyframes, reverseEasing } from '@/lib/export/loop'
import { applyTo, invert, multiply, placeAround, type Matrix } from '@/lib/svg/placement'
import { renameClashingIds } from '@/lib/svg/clashing-ids'
import { DEFAULT_ARTWORK, DEFAULT_PARAMS } from '@/types'

const node = (n: number, tag: SceneNode['tag'], parent: number | null, extra: Partial<SceneNode> = {}): SceneNode => ({
  id: `rf-node-${n}`, tag, parentId: parent ? `rf-node-${parent}` : null, label: '', depth: 0, childCount: 0,
  bbox: { x: 0, y: 0, width: 10, height: 10 }, ...extra,
})
const SCENE: SceneManifest = { width: 100, height: 100, nodes: [
  node(1, 'g', null, { label: 'cat' }), node(2, 'path', 1, { stroke: '#111111' }), node(3, 'circle', null, { fill: '#ff0000' }), node(4, 'path', null),
] }
const track = (n: number, rotate = 10) => ({
  targetId: `rf-node-${n}`, originX: 0.5, originY: 0.5, delay: 0, easing: 'ease' as const,
  keyframes: [{ offset: 0, rotate: 0 }, { offset: 1, rotate }],
})
const PLAN: AnimationPlan = { version: 1, name: 'Now', duration: 2, easing: 'ease-in-out', tracks: [1, 3, 4].map(n => ({
  targetId: `rf-node-${n}`, origin: { x: 0.1, y: 0.2 }, delay: 0.123, easing: 'linear', keyframes: [{ offset: 0, x: 0 }, { offset: 1, x: n }],
})) }
const LOOK: Look = { activePresetId: null, customAnimationPlan: null, params: DEFAULT_PARAMS, artwork: DEFAULT_ARTWORK }
const reply = (change: Partial<AiReply>): AiReply => ({ named: [], motion: 'keep', presetId: null, plan: null, params: null, artwork: null, title: 'T', reply: 'R', next: [], ...change })
const plan = (change: Partial<NonNullable<AiReply['plan']>>) => reply({ motion: 'plan', plan: { startOver: false, duration: 1, tracks: [], still: [], ...change } })

describe('turning a reply into a look', () => {
  it('leaves parts that were not mentioned exactly as they were', () => {
    const next = buildLook(plan({ tracks: [track(3, 45)] }), { ...LOOK, customAnimationPlan: PLAN }, SCENE, [])!
    const tracks = next.customAnimationPlan!.tracks
    expect(tracks.filter(t => t.targetId !== 'rf-node-3')).toEqual([PLAN.tracks[0], PLAN.tracks[2]])
    expect(tracks.find(t => t.targetId === 'rf-node-3')!.keyframes[1].rotate).toBe(45)
  })

  it('ignores changes outside the chosen part, even when told to start over', () => {
    const current = { ...LOOK, customAnimationPlan: PLAN }
    const answer = { ...plan({ startOver: true, duration: 9, tracks: [track(2), track(3), track(4)], still: ['rf-node-4'] }), params: { speed: 3, delay: 1, loop: 'loop' as const, direction: 'out' as const, easing: 'back' as const } }
    const next = buildLook(answer, current, SCENE, [], ['rf-node-1'])!
    expect(next.customAnimationPlan!.tracks.map(t => t.targetId)).toEqual(['rf-node-1', 'rf-node-3', 'rf-node-4', 'rf-node-2'])
    expect(next.customAnimationPlan!.tracks.slice(0, 3)).toEqual(PLAN.tracks)
    expect(next.customAnimationPlan!.duration).toBe(2)
    expect(next.params).toEqual({ ...DEFAULT_PARAMS, loop: 'loop' })
  })

  it('keeps the other parts looping when a chosen part should move once', () => {
    const current: Look = { ...LOOK, customAnimationPlan: PLAN, params: { ...DEFAULT_PARAMS, loop: 'loop' } }
    const answer = { ...plan({ tracks: [track(3, 360)] }), params: { speed: 1, delay: 0, loop: 'once' as const, direction: 'in' as const, easing: 'ease' as const } }
    expect(buildLook(answer, current, SCENE, [], ['rf-node-3'])!.params.loop).toBe('loop')
  })

  it('will not swap the whole plan for a preset when one part was chosen', () => {
    expect(buildLook(reply({ motion: 'preset', presetId: 'tada' }), { ...LOOK, customAnimationPlan: PLAN }, SCENE, [], ['rf-node-3'])).toBeNull()
  })

  it('stops a part, and gives nothing back when no part exists', () => {
    const current = { ...LOOK, customAnimationPlan: PLAN }
    expect(buildLook(plan({ still: ['rf-node-3'] }), current, SCENE, [])!.customAnimationPlan!.tracks).toHaveLength(2)
    expect(buildLook(plan({ tracks: [track(99)] }), LOOK, SCENE, [])).toBeNull()
    expect(buildLook(plan({ tracks: [track(1)] }), LOOK, null, [])).toBeNull()
  })

  it('always makes a plan that can be saved, whatever the numbers', () => {
    const wild = { ...track(3), delay: -4, originX: 7, keyframes: [{ offset: 0.9, scaleX: 0, x: 1e9 }, { offset: 0.2, rotate: 5 }, { offset: 0.2, rotate: 6 }, { offset: 4, opacity: 8, blur: -3 }] }
    const next = buildLook(plan({ duration: 500, tracks: [wild] }), LOOK, SCENE, [])!
    expect(AnimationPlanSchema.safeParse(next.customAnimationPlan).success).toBe(true)
  })

  it('changes only colours that are in the file', () => {
    const next = buildLook(reply({ artwork: { background: '#101010', padding: 80, colors: [{ from: '#FF0000', to: '#00ff00' }, { from: '#123456', to: '#000000' }, { from: '#ff0000', to: 'red' }] } }), LOOK, SCENE, ['#ff0000'])!
    expect(next.artwork).toEqual({ background: '#101010', padding: 50, colors: { '#ff0000': '#00ff00' } })
    expect(buildLook(reply({ artwork: { background: 'none', padding: null, colors: [] } }), next, SCENE, [])!.artwork.background).toBeNull()
  })

  it('can tell when nothing changed', () => {
    expect(sameLook(LOOK, buildLook(reply({}), LOOK, SCENE, [])!)).toBe(true)
    expect(sameLook({ ...LOOK, customAnimationPlan: PLAN }, { ...LOOK, customAnimationPlan: { ...PLAN, name: 'Other' } })).toBe(true)
    expect(sameLook(LOOK, { ...LOOK, customAnimationPlan: PLAN })).toBe(false)
  })
})

describe('keyframes', () => {
  it('carries a movement across frames that do not mention it', () => {
    expect(tidyKeyframes([{ offset: 0, y: 0, opacity: 0 }, { offset: 0.5, opacity: 1 }, { offset: 1, y: 10 }], false))
      .toEqual([{ offset: 0, y: 0, opacity: 0 }, { offset: 0.5, y: 5, opacity: 1 }, { offset: 1, y: 10, opacity: 1 }])
  })
  it('draws only outlines, and drops tracks that do nothing', () => {
    const frames = [{ offset: 0, draw: 0 }, { offset: 1, draw: 1 }]
    expect(tidyKeyframes(frames, true)).toEqual(frames)
    expect(tidyKeyframes(frames, false)).toBeNull()
    expect(tidyKeyframes([{ offset: 0, x: 0 }, { offset: 1, x: 0 }], true)).toBeNull()
  })
  it('makes movement smaller without stopping a spin short', () => {
    const energetic: AnimationPlan = { ...PLAN, tracks: [{ ...PLAN.tracks[0], keyframes: [{ offset: 0, x: 0, rotate: 0, scaleX: 0.05 }, { offset: 1, x: 20, rotate: 360, scaleX: 1.2 }] }] }
    expect(adjustEnergy(energetic, 0.5).tracks[0].keyframes).toEqual([{ offset: 0, x: 0, rotate: 0, scaleX: 0.05 }, { offset: 1, x: 10, rotate: 360, scaleX: 1.1 }])
  })
  it('keeps a pace set for one step when a file repeats by itself, both ways', () => {
    const frames = [{ offset: 0, body: 'opacity: 0; animation-timing-function: ease-in' }, { offset: 0.5, body: 'opacity: 1' }, { offset: 1, body: 'opacity: 0' }]
    const css = cycleKeyframes('n', frames, { duration: 1, delay: 0, iterations: 2, direction: 'alternate', easing: 'linear' }, 2)
    const paces = [...css.matchAll(/timing-function: ([^;}]+)/g)].map(m => m[1].trim())
    expect(css.match(/timing-function/g)).toHaveLength(5)
    // out, out, [turn] back, back
    expect(paces.slice(0, 2)).toEqual(['ease-in', 'linear'])
    expect(paces[3]).toBe(reverseEasing('ease-in'))
  })
})

describe('keeping shapes in place', () => {
  const read = (css: string): Matrix => (css ? css.match(/matrix\((.*)\)/)![1].split(',').map(Number) : [1, 0, 0, 1, 0, 0]) as unknown as Matrix
  const at = (x: number, y: number): Matrix => [1, 0, 0, 1, x, y]
  const own: Matrix = [0.1, 0, 0, -0.1, 0, 200]
  const parent: Matrix = [2, 0, 0, 2, 5, 5]
  const origin: [number, number] = [450, 450]
  /** What the browser draws: the transform list, around the origin. */
  const drawn = (motion: Matrix) => {
    const around = placeAround(own, parent, origin, false)!
    const list = multiply(read(around.before), multiply(motion, read(around.after)))
    return multiply(parent, multiply(at(...origin), multiply(list, at(-origin[0], -origin[1]))))
  }
  const rest = multiply(parent, own)

  it('does not move a shape that is at rest', () => {
    drawn([1, 0, 0, 1, 0, 0]).forEach((n, i) => expect(n).toBeCloseTo(rest[i], 3))
  })
  it('moves in the drawing’s own units, whatever the shape is scaled by', () => {
    const [x, y] = applyTo(drawn(at(7, -3)), 100, 100)
    const [x0, y0] = applyTo(rest, 100, 100)
    expect([x - x0, y - y0].map(n => Number(n.toFixed(3)))).toEqual([7, -3])
  })
  it('turns around the origin', () => {
    const turned = applyTo(drawn([0, 1, -1, 0, 0, 0]), ...origin)
    applyTo(rest, ...origin).forEach((n, i) => expect(turned[i]).toBeCloseTo(n, 3))
  })
  it('gives up on a shape squashed flat', () => {
    expect(invert([0, 0, 0, 1, 0, 0])).toBeNull()
    expect(placeAround(own, [0, 0, 0, 1, 0, 0], origin, false)).toBeNull()
  })
})

describe('what is sent', () => {
  it('describes parts and colours but no drawing data', () => {
    const request = RequestSchema.parse({ prompt: ' Spin it ', context: { fileName: 'a.svg', look: { ...LOOK, customAnimationPlan: PLAN }, scene: SCENE, palette: ['#ff0000'], selected: ['rf-node-3'], history: [{ prompt: 'a', reply: 'b' }] } })
    const text = describeRequest(request)
    expect(text).toContain('rf-node-2 path in rf-node-1 box 0 0 10 10 stroke #111111')
    expect(text).toContain('SELECTED: rf-node-3')
    expect(text).toContain('REQUEST: "Spin it"')
  })
})

describe('ids that clash with the page', () => {
  it('renames them everywhere they are used, and nothing else', () => {
    const file = '<svg><style>#head{fill:red} #header{fill:blue}</style><g id="head"/><g id="header"/><path fill="url(#head)" data-id="head"/><use href="#head"/><g id="head_"/></svg>'
    expect(renameClashingIds(file, id => id === 'head'))
      .toBe('<svg><style>#head__{fill:red} #header{fill:blue}</style><g id="head__"/><g id="header"/><path fill="url(#head__)" data-id="head"/><use href="#head__"/><g id="head_"/></svg>')
    expect(renameClashingIds(file, () => false)).toBe(file)
  })
})

it('keeps settings changed by hand while the AI was working', () => {
  const sent = { ...LOOK, artwork: { ...DEFAULT_ARTWORK, colors: { '#111111': '#222222' } } }
  const now = { ...sent, params: { ...DEFAULT_PARAMS, speed: 3 }, artwork: { ...sent.artwork, background: '#ffffff', colors: { '#111111': '#333333' } } }
  const answer = { ...sent, customAnimationPlan: PLAN, params: { ...DEFAULT_PARAMS, loop: 'loop' as const }, artwork: { ...sent.artwork, padding: 10, colors: { '#111111': '#222222', '#ff0000': '#00ff00' } } }
  expect(keepHandChanges(sent, now, answer)).toEqual({
    activePresetId: null, customAnimationPlan: PLAN, params: { ...DEFAULT_PARAMS, speed: 3, loop: 'loop' },
    artwork: { background: '#ffffff', padding: 10, colors: { '#111111': '#333333', '#ff0000': '#00ff00' } },
  })
  expect(keepHandChanges(sent, sent, answer)).toEqual(answer)
})

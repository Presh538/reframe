import { instantEdit, standIn } from '@/lib/custom-animation/instant'
import type { Look } from '@/lib/custom-animation/ai-reply'
import type { AnimationPlan, SceneManifest } from '@/lib/custom-animation/schema'
import { IDEAS } from '@/components/editor/ai/ideas'
import { DEFAULT_ARTWORK, DEFAULT_PARAMS } from '@/types'

const PLAN: AnimationPlan = { version: 1, name: 'Now', duration: 2, tracks: [{
  targetId: 'rf-node-1', origin: { x: 0.5, y: 0.5 }, delay: 0, easing: 'ease', keyframes: [{ offset: 0, y: 0 }, { offset: 1, y: 40 }],
}] }
const EMPTY: Look = { activePresetId: null, customAnimationPlan: null, params: DEFAULT_PARAMS, artwork: DEFAULT_ARTWORK }
const PRESET: Look = { ...EMPTY, activePresetId: 'bounce-in' }
const CUSTOM: Look = { ...EMPTY, customAnimationPlan: PLAN }
const scene = (size: number): SceneManifest => ({ width: 100, height: 100, nodes: [
  { id: 'rf-node-1', tag: 'rect', parentId: null, label: '', depth: 0, childCount: 0, bbox: { x: 0, y: 0, width: size, height: size } },
] })
const SMALL = scene(40)
const run = (text: string, look = PRESET, on = SMALL) => instantEdit(text, look, on)

describe('small requests carried out without the AI', () => {
  it.each([
    ['faster', 1.3], ['Make it faster, please.', 1.3], ['a bit slower', 0.87], ['Can you make it much faster?', 1.75],
    ['speed it up', 1.3], ['slow it down a bit', 0.87], ['play it at half speed', 0.5], ['twice as fast', 2],
  ])('%s', (text, speed) => expect(run(text)!.look.params.speed).toBe(speed))

  it('changes repeat, delay, background and padding', () => {
    expect(run('loop it')!.look.params.loop).toBe('loop')
    expect(run("don't loop", { ...PRESET, params: { ...DEFAULT_PARAMS, loop: 'loop' } })!.look.params.loop).toBe('once')
    expect(run('wait 1.5 seconds')!.look.params.delay).toBe(1.5)
    expect(run('Make the background dark')!.look.artwork.background).toBe('#111111')
    expect(run('put it on a #FF0044 background')!.look.artwork.background).toBe('#ff0044')
    expect(run('add some space around it')!.look.artwork.padding).toBe(10)
  })

  it('does several at once, or none of them', () => {
    const both = run('Make it slower and loop it')!
    expect(both.look.params).toMatchObject({ speed: 0.77, loop: 'loop' })
    expect(both.reply).toBe('It now plays at 0.77× speed. It now loops.')
    expect(run('Make it slower and let the star twinkle')).toBeNull()
  })

  it('makes a plan calmer by moving less, and a preset by slowing down', () => {
    expect(run('calmer', CUSTOM)!.look.customAnimationPlan!.tracks[0].keyframes[1].y).toBe(30)
    expect(run('calmer')!.look.params.speed).toBe(0.8)
  })

  it('says so when nothing changes', () => {
    const fast = { ...PRESET, params: { ...DEFAULT_PARAMS, speed: 4 } }
    expect(run('faster', fast)).toMatchObject({ changed: false, reply: 'It is already at top speed.' })
    expect(run('loop it', { ...EMPTY, activePresetId: 'spin-loop' })).toMatchObject({ changed: false })
  })

  it('applies a preset by name', () => {
    expect(run('use the Bounce Loop preset')!.look.activePresetId).toBe('bounce-loop')
    expect(run('use more energy')).toBeNull()
  })

  it.each([
    'make the star faster', 'make it bounce', 'not faster', 'make it dark', 'loop it three times', 'make the background darker',
    'wait 5 seconds', 'speed it down', 'fade in', 'make the background dark and the cat white', '', 'and',
  ])('leaves "%s" to the AI', text => expect(run(text)).toBeNull())

  it('leaves the change to the AI when the editor could not make it show', () => {
    expect(run('make the background dark', PRESET, scene(100))).toBeNull()
    expect(run('play once', { ...EMPTY, activePresetId: 'spin-loop' })).toBeNull()
    expect(run('faster', EMPTY)).toBeNull()
  })

  it('never answers one of the suggested ideas itself', () => {
    for (const text of IDEAS.flatMap(group => [...group.prompts])) for (const look of [EMPTY, PRESET, CUSTOM]) expect(run(text, look)).toBeNull()
  })
})

describe('the preset that stands in when the AI is down', () => {
  it.each([
    ['Give it a quick shake, like a notification', 'shake'], ['Bring each part in one after another, rising and settling softly', 'stagger-reveal'],
    ['Drop the pieces in from above so they land and squash slightly', 'bounce-in'], ['Make it breathe gently in a loop, about three seconds long', 'pulse-breathe'],
    ['draw the logo on', 'draw-on'],
  ])('%s', (text, id) => expect(standIn(text, EMPTY)!.look.activePresetId).toBe(id))

  it('repeats when asked to', () => expect(standIn('fade in on a loop', EMPTY)!.look.params.loop).toBe('loop'))

  it.each(['Make the character blink and tilt its head now and then', 'Turn it into shades of a single colour', "don't spin", 'xyz'])(
    'has nothing for "%s"', text => expect(standIn(text, EMPTY)).toBeNull())

  it('does not replace motion made for this artwork', () => expect(standIn('make it spin', CUSTOM)).toBeNull())
})

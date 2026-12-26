import { keyframeDeclarations } from '@/lib/custom-animation/apply'
import type { AnimationPlan, CustomKeyframe, CustomTrack } from '@/lib/custom-animation/schema'
import { DEFAULT_ARTWORK, DEFAULT_PARAMS, EASING_CSS } from '@/types'
import type { Look } from '@/lib/custom-animation/ai-reply'
import * as drawings from './drawings'

export interface Sample {
  id: string
  name: string
  source: string
  plan: AnimationPlan
  /** The tile's colour here, and the artwork's background in the editor. */
  background: string
}

/** The tags markNodes counts, in the order it counts them. */
const PART = /<(g|path|circle|rect|ellipse)\b([^>]*)>/g

/** What each named part does, and the point it turns and grows from. */
type Motion = Record<string, [origin: [number, number], frames: CustomKeyframe[]]>

function sample(id: string, name: string, source: string, background: string, duration: number, motion: Motion): Sample {
  const parts = [...source.matchAll(PART)].map(match => /\bid="([^"]+)"/.exec(match[2])?.[1])
  const tracks = Object.entries(motion).map(([part, [origin, keyframes]]): CustomTrack => {
    const index = parts.indexOf(part)
    if (index < 0) throw new Error(`${name} has no part called ${part}`)
    return { targetId: `rf-node-${index + 1}`, origin: { x: origin[0], y: origin[1] }, delay: 0, easing: 'ease-in-out', keyframes }
  })
  return { id, name, source, background, plan: { version: 1, name: `${name} loop`, duration, easing: 'ease-in-out', tracks } }
}

/** There and back, so a loop has no seam. */
const sway = (change: Omit<CustomKeyframe, 'offset'>, at = 0.5): CustomKeyframe[] => [{ offset: 0 }, { offset: at, ...change }, { offset: 1 }]

const blink = (at: number): CustomKeyframe[] =>
  [{ offset: 0 }, { offset: at }, { offset: at + 0.03, scaleY: 0.08 }, { offset: at + 0.07 }, { offset: 1 }]

/** Even steps round a circle: `turn` runs from 0 to 1, and 1 is 0 again. */
const cycle = (frame: (turn: number) => Omit<CustomKeyframe, 'offset'>, steps = 12): CustomKeyframe[] =>
  Array.from({ length: steps + 1 }, (_, step) => ({ offset: step / steps, ...frame((step % steps) / steps), ...(step < steps && { easing: 'linear' }) }))

const wave = (turn: number) => Math.sin(turn * 2 * Math.PI)
const spin = (turns: number): CustomKeyframe[] => [{ offset: 0, easing: 'linear' }, { offset: 1, rotate: 360 * turns }]

const jump = (at: number): CustomKeyframe[] => [
  { offset: 0 }, { offset: at }, { offset: at + 0.07, scaleX: 1.12, scaleY: 0.78, easing: 'ease-out' }, { offset: at + 0.2, y: -62, scaleX: 0.94, scaleY: 1.08, easing: 'ease-in' },
  { offset: at + 0.33, scaleX: 1.1, scaleY: 0.84 }, { offset: at + 0.42 }, { offset: 1 },
]
/** The shadow of something that does `jump`. */
const shade = (at: number): CustomKeyframe[] =>
  [{ offset: 0 }, { offset: at + 0.07, scaleX: 1.08, easing: 'ease-out' }, { offset: at + 0.2, scaleX: 0.6, scaleY: 0.6, opacity: 0.4, easing: 'ease-in' }, { offset: at + 0.33 }, { offset: 1 }]
    .map((frame): CustomKeyframe => ({ opacity: 1, ...frame } as CustomKeyframe))

/** Two different beats per round, so neighbouring bars never move together. */
const beat = (low: number, high: number): CustomKeyframe[] =>
  [{ offset: 0 }, { offset: 0.2, scaleY: low }, { offset: 0.42, scaleY: high }, { offset: 0.64, scaleY: low * 1.3 }, { offset: 0.82, scaleY: high * 0.9 }, { offset: 1 }]
const BEATS = [[0.5, 1.5], [1.3, 0.5], [0.45, 1.1], [1.35, 0.6], [0.4, 1.05], [1.2, 0.5], [0.5, 1.1]]

const slab = (y: number): CustomKeyframe[] => [{ offset: 0 }, { offset: 0.14 }, { offset: 0.42, y }, { offset: 0.62, y }, { offset: 0.88 }, { offset: 1 }]

/** Shown between two moments, with a little overshoot on the way in. */
const popBetween = (from: number, to: number): CustomKeyframe[] => [
  { offset: 0, scaleX: 0.4, scaleY: 0.4, opacity: 0 }, { offset: from, scaleX: 0.4, scaleY: 0.4, opacity: 0, easing: 'ease-out' }, { offset: from + 0.07, scaleX: 1.12, scaleY: 1.12, opacity: 1 },
  { offset: from + 0.12, opacity: 1 }, { offset: to, opacity: 1, easing: 'ease-in' }, { offset: to + 0.05, scaleX: 0.4, scaleY: 0.4, opacity: 0 }, { offset: 1, scaleX: 0.4, scaleY: 0.4, opacity: 0 },
]

/** From night to day and back. */
const flip = (night: Omit<CustomKeyframe, 'offset'>, day: Omit<CustomKeyframe, 'offset'>, easing?: CustomKeyframe['easing']): CustomKeyframe[] => [
  { offset: 0, ...night }, { offset: 0.12, ...night, easing }, { offset: 0.3, ...day }, { offset: 0.6, ...day, easing }, { offset: 0.78, ...night }, { offset: 1, ...night },
]

/** A moon's orbit seen from the side: across with one part, nearer and further with another. */
const ACROSS: CustomKeyframe[] = [{ offset: 0 }, { offset: 0.5, x: -430 }, { offset: 1 }]
const NEAR: CustomKeyframe[] = [{ offset: 0, easing: 'ease-out' }, { offset: 0.25, y: 64, scaleX: 1.35, scaleY: 1.35, easing: 'ease-in' }, { offset: 0.5, easing: 'ease-out' }]

/** Five lines share the poster's height. Whichever the wave is on takes the most of it. */
const LINES = 5
const lineHeight = (line: number, turn: number) => 0.06 + (1 - 0.06 * LINES) * (2 / LINES) * Math.cos(Math.PI * (line / LINES - turn)) ** 2
const posterLine = (line: number) => cycle(turn => {
  const above = Array.from({ length: line }, (_, index) => lineHeight(index, turn)).reduce((sum, height) => sum + height, 0)
  return { y: (above - line / LINES) * 376, scaleY: (lineHeight(line, turn) * 376 - 6) / (376 / LINES - 6) }
}, 15)

/** The same kind of motion for a row of parts called `name-1`, `name-2` and so on. */
const each = (name: string, count: number, motion: (index: number) => Motion[string]): Motion =>
  Object.fromEntries(Array.from({ length: count }, (_, index) => [`${name}-${index + 1}`, motion(index)]))

const CENTRE: [number, number] = [0.5, 0.5]
const HEAD: [number, number] = [0.5, 0]
const FOOT: [number, number] = [0.5, 1]

export const SAMPLES: Sample[] = [
  sample('bloom', 'Bloom logo', drawings.bloom, '#2B0A33', 8, {
    flower: [CENTRE, [{ offset: 0 }, { offset: 0.5, rotate: 180 }, { offset: 1, rotate: 360 }]],
    'petals-wide': [CENTRE, [{ offset: 0 }, { offset: 0.25, scaleX: 0.8, scaleY: 0.8 }, { offset: 0.5 }, { offset: 0.75, scaleX: 0.8, scaleY: 0.8 }, { offset: 1 }]],
    'petals-narrow': [CENTRE, [{ offset: 0 }, { offset: 0.25, scaleX: 1.22, scaleY: 1.22, rotate: -30 }, { offset: 0.5 }, { offset: 0.75, scaleX: 1.22, scaleY: 1.22, rotate: -30 }, { offset: 1 }]],
    centre: [CENTRE, [{ offset: 0 }, { offset: 0.25, scaleX: 1.35, scaleY: 1.35 }, { offset: 0.5 }, { offset: 0.75, scaleX: 1.35, scaleY: 1.35 }, { offset: 1 }]],
  }),
  sample('hey', 'Hey lettering', drawings.hey, '#D6FF4B', 2.4, {
    'letter-h': [FOOT, jump(0.02)], 'letter-e': [FOOT, jump(0.14)], 'letter-y': [FOOT, jump(0.26)],
    'shadow-h': [CENTRE, shade(0.02)], 'shadow-e': [CENTRE, shade(0.14)], 'shadow-y': [CENTRE, shade(0.26)],
  }),
  sample('loader', 'Ring loader', drawings.loader, '#0B0B12', 4, {
    'ring-outer': [CENTRE, spin(1)],
    'ring-middle': [CENTRE, [{ offset: 0 }, { offset: 0.5, rotate: 360 }, { offset: 1, rotate: 720 }]],
    'ring-inner': [CENTRE, spin(3)],
    core: [CENTRE, [{ offset: 0 }, { offset: 0.25, scaleX: 0.6, scaleY: 0.6 }, { offset: 0.5 }, { offset: 0.75, scaleX: 0.6, scaleY: 0.6 }, { offset: 1 }]],
  }),
  sample('planet', 'Ringed planet', drawings.planet, '#070919', 9, {
    'moon-back': [CENTRE, ACROSS], 'moon-front': [CENTRE, ACROSS],
    // The back moon goes the whole way round, behind the planet. The front one is seen for the near half only.
    'moon-back-depth': [CENTRE, [NEAR[0], NEAR[1], NEAR[2], { offset: 0.75, y: -64, scaleX: 0.7, scaleY: 0.7, easing: 'ease-in' }, { offset: 1 }]],
    'moon-front-depth': [CENTRE, [...NEAR.map(frame => ({ ...frame, opacity: 1 })), { offset: 0.505, opacity: 0 }, { offset: 0.995, opacity: 0 }, { offset: 1, opacity: 1 }]],
    'stars-1': [CENTRE, cycle(turn => ({ opacity: 0.65 + 0.35 * wave(turn * 3) }))],
    'stars-2': [CENTRE, cycle(turn => ({ opacity: 0.65 + 0.35 * wave(turn * 2 + 0.3) }))],
    'stars-3': [CENTRE, cycle(turn => ({ opacity: 0.65 + 0.35 * wave(turn * 2 + 0.7) }))],
  }),
  sample('payment', 'Tap to pay', drawings.payment, '#E4E5EB', 4.2, {
    card: [CENTRE, [{ offset: 0, y: -34 }, { offset: 0.08, y: -34 }, { offset: 0.34, y: 24 }, { offset: 0.64, y: 24 }, { offset: 0.92, y: -34 }, { offset: 1, y: -34 }]],
    waves: [[0, 0.5], [{ offset: 0, opacity: 1 }, { offset: 0.26, opacity: 1 }, { offset: 0.32, opacity: 0.25 }, { offset: 0.38, opacity: 1 }, { offset: 0.44, opacity: 0.25 }, { offset: 0.5, opacity: 1 }, { offset: 1, opacity: 1 }]],
    paid: [CENTRE, popBetween(0.41, 0.87)],
    tick: [CENTRE, [{ offset: 0, scaleX: 0.1, scaleY: 0.1 }, { offset: 0.45, scaleX: 0.1, scaleY: 0.1, easing: 'back' }, { offset: 0.56 }, { offset: 0.94 }, { offset: 1, scaleX: 0.1, scaleY: 0.1 }]],
  }),
  sample('jelly', 'Jellyfish', drawings.jelly, '#0A3069', 5, {
    jellyfish: [CENTRE, [{ offset: 0, y: 18 }, { offset: 0.45, y: -22 }, { offset: 1, y: 18 }]],
    bell: [FOOT, [{ offset: 0, scaleX: 1.05, scaleY: 0.95 }, { offset: 0.45, scaleX: 0.93, scaleY: 1.08 }, { offset: 1, scaleX: 1.05, scaleY: 0.95 }]],
    // Each a little after the one before it, like a current passing through.
    ...each('tentacle', 8, index => [HEAD, cycle(turn => ({ rotate: 5 * wave(turn - index * 0.06), scaleY: 1 + 0.1 * wave(turn - 0.2 - index * 0.03) }))]),
    'rays-1': [HEAD, cycle(turn => ({ opacity: 0.7 + 0.3 * wave(turn) }))], 'rays-2': [HEAD, cycle(turn => ({ opacity: 0.7 - 0.3 * wave(turn) }))],
    'bubbles-1': [CENTRE, [{ offset: 0, y: 34, opacity: 0, easing: 'linear' }, { offset: 0.3, y: 10, opacity: 1, easing: 'linear' }, { offset: 0.75, y: -26, opacity: 1, easing: 'linear' }, { offset: 0.99, y: -45, opacity: 0, easing: 'linear' }, { offset: 1, y: 34, opacity: 0 }]],
    'bubbles-2': [CENTRE, sway({ y: -18 })],
  }),
  sample('buddy', 'Waving buddy', drawings.buddy, '#C9B6FF', 2.8, {
    'arm-right': [[0, 1], [{ offset: 0 }, { offset: 0.12, rotate: 16 }, { offset: 0.24, rotate: -14 }, { offset: 0.36, rotate: 16 }, { offset: 0.48, rotate: -14 }, { offset: 0.62 }, { offset: 1 }]],
    'arm-left': [[1, 0], sway({ rotate: 10 })],
    body: [FOOT, sway({ scaleX: 1.02, scaleY: 0.97 })],
    eyes: [CENTRE, blink(0.7)],
  }),
  sample('layers', 'Stacked layers', drawings.layers, '#0B3B34', 3.6, {
    'layer-bottom': [CENTRE, slab(20)], 'layer-top': [CENTRE, slab(-34)],
  }),
  sample('toggle', 'Night switch', drawings.toggle, '#D5CEFF', 4, {
    knob: [CENTRE, flip({ rotate: 0 }, { x: 144, rotate: 360 }, 'back')],
    moon: [CENTRE, flip({ opacity: 1 }, { opacity: 0 })],
    'night-sky': [CENTRE, flip({ opacity: 1 }, { opacity: 0 })],
    clouds: [CENTRE, flip({ x: -14, y: 14 }, {})],
    stars: [CENTRE, flip({ opacity: 1 }, { y: -14, opacity: 0 })],
    'star-1': [CENTRE, cycle(turn => ({ opacity: 0.75 + 0.25 * wave(turn * 2) }))], 'star-2': [CENTRE, cycle(turn => ({ opacity: 0.75 - 0.25 * wave(turn * 2) }))],
  }),
  sample('sunrise', 'Desert sunrise', drawings.sunrise, '#4B1F68', 8, {
    sun: [CENTRE, [{ offset: 0, y: 34 }, { offset: 0.5, y: -30 }, { offset: 1, y: 34 }]],
    stars: [CENTRE, [{ offset: 0, opacity: 1 }, { offset: 0.5, opacity: 0.25 }, { offset: 1, opacity: 1 }]],
    'dunes-1': [CENTRE, sway({ x: -8 })], 'dunes-2': [CENTRE, sway({ x: 14 })], 'dunes-3': [CENTRE, sway({ x: -22 })], 'dunes-4': [CENTRE, sway({ x: 32 })],
    birds: [CENTRE, [{ offset: 0, x: -40, y: 12, opacity: 0, easing: 'linear' }, { offset: 0.12, x: -18, y: 6, opacity: 1, easing: 'linear' }, { offset: 0.86, x: 118, y: -22, opacity: 1, easing: 'linear' }, { offset: 0.98, x: 140, y: -28, opacity: 0, easing: 'linear' }, { offset: 1, x: -40, y: 12, opacity: 0 }]],
  }),
  sample('player', 'Music player', drawings.player, '#0E0E13', 4, {
    'light-warm': [CENTRE, sway({ x: 40, y: 18 })], 'light-cool': [CENTRE, sway({ x: -40, y: -18 })],
    'cover-sun': [CENTRE, sway({ y: -14 })],
    ...each('bar', 19, index => [CENTRE, beat(BEATS[index % BEATS.length][0], BEATS[index % BEATS.length][1])]),
    progress: [[0, 0.5], [{ offset: 0, easing: 'linear' }, { offset: 0.84, scaleX: 1.6 }, { offset: 1 }]],
    handle: [CENTRE, [{ offset: 0, easing: 'linear' }, { offset: 0.84, x: 78 }, { offset: 1 }]],
    pause: [CENTRE, [{ offset: 0 }, { offset: 0.25, scaleX: 1.06, scaleY: 1.06 }, { offset: 0.5 }, { offset: 0.75, scaleX: 1.06, scaleY: 1.06 }, { offset: 1 }]],
  }),
  sample('poster', 'Motion poster', drawings.poster, '#FF3B14', 5, each('line', LINES, line => [HEAD, posterLine(line)])),
]

export const getSample = (id: string): Sample => SAMPLES.find(sample => sample.id === id)!

/** Marks a sample's file name, so looking at one does not use up a free project. Renaming it keeps it. */
export const sampleFileName = ({ name }: Pick<Sample, 'name'>) => `${name} sample.svg`

/** What the editor opens with: this motion, on a loop. */
export const sampleLook = ({ plan, background }: Sample): Look => ({
  activePresetId: null,
  customAnimationPlan: plan,
  params: { ...DEFAULT_PARAMS, loop: 'loop', easing: 'ease-in-out' },
  artwork: { ...DEFAULT_ARTWORK, background, padding: 6 },
})

/** The same for a drawing that shows a style. */
export const styleLook = (presetId: string, { background }: Pick<Sample, 'background'>): Look => ({
  activePresetId: presetId,
  customAnimationPlan: null,
  params: { ...DEFAULT_PARAMS, loop: 'loop' },
  artwork: { ...DEFAULT_ARTWORK, background, padding: 6 },
})

const draws = (track: CustomTrack) => track.keyframes.some(frame => frame.draw !== undefined)

/**
 * The drawing with its motion written in, for showing on a page. It needs no
 * script, so it moves as soon as it is seen. The frames come from the same
 * function the editor uses.
 */
export function sampleMarkup({ id, source, plan }: Sample, moves = true): string {
  const byTarget = new Map((moves ? plan.tracks : []).map((track, index) => [track.targetId, { track, name: `s-${id}-${index}` }]))
  let count = 0
  const svg = source.replace(PART, (tag, name: string, attributes: string) => {
    const moving = byTarget.get(`rf-node-${++count}`)
    // The drawings share a page, and an id may appear on it only once.
    const rest = attributes.replace(/\s*\bid="[^"]*"/, '')
    if (!moving) return `<${name}${rest}>`
    const { origin, easing } = moving.track
    // With a length of 1, how much is drawn needs no measuring.
    const outline = draws(moving.track) ? 'stroke-dasharray:1;' : ''
    return `<${name}${outline && ' pathLength="1"'} style="${outline}transform-box:fill-box;transform-origin:${origin.x * 100}% ${origin.y * 100}%;animation:${moving.name} ${plan.duration}s ${EASING_CSS[easing]} infinite"${rest}>`
  })
    // A page can hold a drawing more than once, each with its own gradients.
    .replace(/\bid="([^"]+)"/g, `id="s-${id}-$1"`).replace(/url\(#/g, `url(#s-${id}-`)
  const keyframes = [...byTarget.values()].map(({ track, name }) =>
    `@keyframes ${name}{${track.keyframes.map(frame => `${frame.offset * 100}%{${keyframeDeclarations(frame, draws(track) ? 1 : 0, true)}}`).join('')}}`)
  return `<style>${keyframes.join('')}</style>${svg}`
}

/**
 * What the AI may answer, and how an answer becomes a look for the editor.
 *
 * The model writes a loose reply and this file makes it safe: numbers are pulled
 * into range, gaps are filled, and parts it had no business touching are put
 * back. Refusing a slightly untidy reply would throw away good motion.
 */
import { z } from 'zod'
import type { AnimParams, ArtworkSettings } from '@/types'
import type { AnimationPlan, CustomKeyframe, CustomTrack, SceneManifest } from './schema'

export const PRESET_IDS = [
  // Logo
  'draw-on', 'fade-up-scale', 'bounce-in', 'blur-rise', 'skew-reveal',
  'fill-reveal', 'slide-in', 'zoom-in', 'cascade',
  // Icon
  'wiggle', 'pulse-breathe', 'spin-loop', 'path-in', 'pop-settle',
  'tada', 'bounce-loop', 'flip', 'glow-pulse', 'color-pop',
  // Illustration
  'float-loop', 'shake', 'wave-path', 'scale-stagger', 'parallax-drift',
  'liquid-morph', 'hue-sweep', 'stagger-reveal',
  // UI
  'checkmark-draw', 'loading-spin', 'arrow-slide-in', 'typewriter',
  'elastic-unfold', 'progress-fill', 'ping', 'fade-blur',
] as const

const Easing = z.enum(['linear', 'ease', 'ease-in', 'ease-out', 'ease-in-out', 'spring', 'back', 'snappy'])

const ReplyTrackSchema = z.object({
  targetId: z.string(),
  originX: z.number().describe('0 left edge, 0.5 middle, 1 right edge of the part'),
  originY: z.number().describe('0 top edge, 0.5 middle, 1 bottom edge of the part'),
  delay: z.number().describe('Seconds before this part starts'),
  easing: Easing,
  keyframes: z.array(z.object({
    offset: z.number(),
    x: z.number().optional(),
    y: z.number().optional(),
    rotate: z.number().optional(),
    scaleX: z.number().optional(),
    scaleY: z.number().optional(),
    opacity: z.number().optional(),
    blur: z.number().optional(),
    draw: z.number().optional(),
    easing: Easing.optional().describe('Pace from this frame to the next, when it differs from the track'),
  })),
})

/** The shape the model fills in. Limits are left out: `buildLook` applies them. */
export const AiReplySchema = z.object({
  // First on purpose: it has to find each thing before it writes motion for it.
  // Without this it moved some other shape and said the tail was swaying.
  named: z.array(z.object({
    thing: z.string().describe('One thing the request names, in its words'),
    evidence: z.string().describe('What shows which lines are this thing: a name, or a size and place only it would have. Or why no line is'),
    ids: z.array(z.string()).describe('Those lines. Empty when it is drawn as part of a bigger shape, or you would be guessing'),
  })).describe('Every separate thing the request asks to move. Empty when it is about the whole artwork'),
  motion: z.enum(['preset', 'plan', 'keep']).describe('preset: use presetId. plan: use plan. keep: leave the motion as it is'),
  presetId: z.enum(PRESET_IDS).nullable(),
  plan: z.object({
    startOver: z.boolean().describe('true replaces the whole current plan; false changes only the parts listed here'),
    duration: z.number().describe('Seconds for one play'),
    tracks: z.array(ReplyTrackSchema),
    still: z.array(z.string()).describe('IDs of parts that should stop moving'),
  }).nullable(),
  params: z.object({
    speed: z.number(),
    delay: z.number(),
    loop: z.enum(['once', 'loop', 'bounce']),
    direction: z.enum(['in', 'out', 'in-out']),
    easing: Easing,
  }).nullable().describe('null leaves every setting as it is'),
  artwork: z.object({
    background: z.string().nullable().describe('#rrggbb, "none" to remove it, or null to leave it'),
    padding: z.number().nullable().describe('0 to 50 percent, or null to leave it'),
    colors: z.array(z.object({ from: z.string(), to: z.string() })).describe('"from" is a file colour from COLOURS'),
  }).nullable(),
  title: z.string().describe('Two to four words naming this version'),
  reply: z.string().describe('One short, plain sentence for the user saying what changed'),
  next: z.array(z.string()).describe('Two short follow-up requests worth trying next'),
})
export type AiReply = z.infer<typeof AiReplySchema>

/** Everything the AI can change. One of these is one version. */
export interface Look {
  activePresetId: string | null
  customAnimationPlan: AnimationPlan | null
  params: AnimParams
  artwork: ArtworkSettings
}

/**
 * The AI answers what it was sent. Settings someone changed by hand while it was
 * working are newer than that, so they stay.
 */
export function keepHandChanges(sent: Look, now: Look, answer: Look): Look {
  const newer = <T extends object>(from: T, to: T): Partial<T> =>
    Object.fromEntries(Object.entries(to).filter(([key, value]) => value !== from[key as keyof T])) as Partial<T>
  const { colors: sentColors, ...sentArtwork } = sent.artwork
  const { colors, ...artwork } = now.artwork
  return {
    ...answer,
    params: { ...answer.params, ...newer(sent.params, now.params) },
    artwork: { ...answer.artwork, ...newer(sentArtwork, artwork), colors: { ...answer.artwork.colors, ...(newer(sentColors, colors) as Record<string, string>) } },
  }
}

export interface AnimateResponse {
  /** False when the request needed no change, which costs nothing. */
  changed: boolean
  look: Look
  title: string
  reply: string
  next: string[]
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
const tidy = (n: number) => Number(n.toFixed(3))
const HEX = /^#[0-9a-f]{6}$/
const RANGE = {
  x: [-2000, 2000], y: [-2000, 2000], rotate: [-1080, 1080], scaleX: [0.05, 10], scaleY: [0.05, 10],
  opacity: [0, 1], blur: [0, 60], draw: [0, 1],
} as const
type Property = keyof typeof RANGE
const PROPERTIES = Object.keys(RANGE) as Property[]
const limit = (property: Property, n: number) => clamp(n, RANGE[property][0], RANGE[property][1])

/**
 * Ordered frames from 0 to 1. Something set in one frame and left out of the
 * next means "carry on", so it is worked out from its neighbours; CSS would
 * snap it back to nothing.
 */
export function tidyKeyframes(raw: z.infer<typeof ReplyTrackSchema>['keyframes'], canDraw: boolean): CustomKeyframe[] | null {
  const byOffset = new Map<number, (typeof raw)[number]>()
  for (const frame of raw) {
    if (Number.isFinite(frame.offset)) byOffset.set(tidy(clamp(frame.offset, 0, 1)), frame)
  }
  let frames = [...byOffset].sort((a, b) => a[0] - b[0]).map(([offset, frame]) => ({ ...frame, offset }))
  if (frames.length < 2) return null
  if (frames[0].offset > 0) frames.unshift({ ...frames[0], offset: 0 })
  if (frames.at(-1)!.offset < 1) frames.push({ ...frames.at(-1)!, offset: 1 })
  if (frames.length > 16) frames = [...frames.slice(0, 15), frames.at(-1)!]

  const out: CustomKeyframe[] = frames.map(({ offset, easing }) => ({ offset, ...(easing && { easing }) }))
  let moves = false
  for (const property of PROPERTIES) {
    if (property === 'draw' && !canDraw) continue
    const known = frames.flatMap((frame, i) => Number.isFinite(frame[property]) ? [{ i, at: frame.offset, value: limit(property, frame[property]!) }] : [])
    if (!known.length) continue
    const values = frames.map((frame, i) => {
      const before = known.findLast(k => k.i <= i)
      const after = known.find(k => k.i >= i)
      if (!before || !after) return (before ?? after)!.value
      if (before.i === after.i) return before.value
      return before.value + (after.value - before.value) * (frame.offset - before.at) / (after.at - before.at)
    })
    const rest = property === 'scaleX' || property === 'scaleY' || property === 'opacity' || property === 'draw' ? 1 : 0
    if (values.every(value => value === rest)) continue
    moves = true
    values.forEach((value, i) => { out[i][property] = tidy(value) })
  }
  return moves ? out : null
}

/** The chosen parts and everything inside them. */
export function withChildren(ids: string[], scene: SceneManifest): Set<string> {
  const all = new Set(ids)
  // Nodes come in document order, so parents are seen before their children.
  for (const node of scene.nodes) if (node.parentId && all.has(node.parentId)) all.add(node.id)
  return all
}

const OUTLINED = new Set(['path', 'circle', 'rect', 'ellipse', 'line', 'polyline', 'polygon'])

/** Null when nothing in the reply can be used on this artwork. */
export function buildLook(reply: AiReply, current: Look, scene: SceneManifest | null, palette: string[], selected: string[] = []): Look | null {
  const look: Look = { ...current }
  const before = current.customAnimationPlan
  /** Someone who points at a part wants the others left alone. */
  const only = selected.length && scene ? withChildren(selected, scene) : null
  const keepsOthers = only !== null && before !== null

  if (reply.motion === 'preset' && reply.presetId && !keepsOthers) {
    look.activePresetId = reply.presetId
    look.customAnimationPlan = null
  } else if (reply.motion !== 'keep') {
    const nodes = new Map(scene?.nodes.map(node => [node.id, node]) ?? [])
    const tracks = new Map<string, CustomTrack>()
    for (const track of reply.plan?.tracks ?? []) {
      const node = nodes.get(track.targetId)
      if (!node || tracks.has(track.targetId) || (keepsOthers && !only.has(track.targetId))) continue
      const keyframes = tidyKeyframes(track.keyframes, OUTLINED.has(node.tag) && node.stroke !== undefined)
      if (!keyframes) continue
      tracks.set(track.targetId, {
        targetId: track.targetId,
        origin: { x: tidy(clamp(track.originX, 0, 1)), y: tidy(clamp(track.originY, 0, 1)) },
        delay: tidy(clamp(track.delay, 0, 10)),
        easing: track.easing,
        keyframes,
      })
    }
    const merging = before !== null && (keepsOthers || !reply.plan?.startOver)
    const still = new Set((reply.plan?.still ?? []).filter(id => !keepsOthers || only.has(id)))
    if (!tracks.size && !(merging && before.tracks.some(track => still.has(track.targetId)))) return null

    const kept = merging ? before.tracks.filter(track => !tracks.has(track.targetId) && !still.has(track.targetId)) : []
    // Kept parts stay in their old order, so nothing shifts in the saved plan.
    const all = [...kept, ...tracks.values()].slice(0, 40)
    look.activePresetId = null
    look.customAnimationPlan = all.length ? {
      version: 1,
      name: (reply.title.trim() || 'Custom motion').slice(0, 80),
      // One length is shared, so changing it would change every other part.
      duration: keepsOthers || !reply.plan ? before?.duration ?? 1.2 : tidy(clamp(reply.plan.duration, 0.2, 20)),
      tracks: all,
      easing: merging ? before.easing : (reply.params?.easing ?? current.params.easing),
    } : null
  }

  if (reply.params) {
    const { speed, delay, loop, direction, easing } = reply.params
    look.params = keepsOthers
      // Repeat is shared too: stopping it for one part would stop them all.
      ? { ...current.params, loop: current.params.loop === 'once' ? loop : current.params.loop }
      : { ...current.params, speed: clamp(speed, 0.25, 4), delay: clamp(delay, 0, 2), loop, direction, easing }
  }

  if (reply.artwork) {
    const { background, padding, colors } = reply.artwork
    const artwork = { ...current.artwork }
    const asked = background?.trim().toLowerCase()
    if (asked === 'none' || asked === 'transparent') artwork.background = null
    else if (asked && HEX.test(asked)) artwork.background = asked
    if (padding !== null && Number.isFinite(padding)) artwork.padding = Math.round(clamp(padding, 0, 50))
    const swaps = { ...artwork.colors }
    for (const { from, to } of colors) {
      const [a, b] = [from.trim().toLowerCase(), to.trim().toLowerCase()]
      if (!palette.includes(a) || !HEX.test(b)) continue
      if (a === b) delete swaps[a]
      else swaps[a] = b
    }
    artwork.colors = swaps
    look.artwork = artwork
  }
  return look
}

const canonical = (value: unknown): string => JSON.stringify(value, (_, v: unknown) =>
  v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v)

/** Whether two looks would play the same. A new name alone is not a change. */
export function sameLook(a: Look, b: Look): boolean {
  const bare = (look: Look) => canonical({ ...look, customAnimationPlan: look.customAnimationPlan && { ...look.customAnimationPlan, name: '' } })
  return bare(a) === bare(b)
}

/** Turns the movement in a plan up or down, without asking the AI again. */
export function adjustEnergy(plan: AnimationPlan, factor: number): AnimationPlan {
  return {
    ...plan,
    tracks: plan.tracks.map(track => {
      const turns = track.keyframes.map(frame => frame.rotate ?? 0)
      // A full turn has to stay a full turn, or a spinner stops short.
      const spins = Math.max(...turns) - Math.min(...turns) >= 360
      return {
        ...track,
        keyframes: track.keyframes.map(frame => {
          const next = { ...frame }
          for (const property of ['x', 'y', 'rotate', 'blur'] as const) {
            if (next[property] === undefined || (property === 'rotate' && spins)) continue
            next[property] = tidy(limit(property, next[property] * factor))
          }
          // Entrances grow from nearly nothing. Only the overshoot is energy.
          for (const property of ['scaleX', 'scaleY'] as const) {
            const value = next[property]
            if (value !== undefined && value > 0.3) next[property] = tidy(clamp(1 + (value - 1) * factor, 0.3, RANGE[property][1]))
          }
          return next
        }),
      }
    }),
  }
}

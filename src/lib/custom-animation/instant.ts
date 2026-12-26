/**
 * Small requests the editor can carry out itself: at once, free, and with
 * nothing sent anywhere. Every word has to be understood. Anything else is left
 * for the AI, because half of what someone asked for is worse than a short wait.
 */
import { PRESETS, PRESET_MAP } from '@/lib/presets'
import { adjustEnergy, sameLook, type Look } from './ai-reply'
import type { SceneManifest } from './schema'

export interface InstantResult { changed: boolean; look: Look; title: string; reply: string }

/** These repeat and run forwards whatever the panel says. */
const ALWAYS_LOOP = new Set([
  'pulse-breathe', 'spin-loop', 'bounce-loop', 'glow-pulse', 'float-loop', 'wave-path', 'parallax-drift', 'loading-spin', 'ping',
])

const COLORS: Record<string, string> = {
  dark: '#111111', black: '#000000', light: '#f5f5f5', white: '#ffffff', grey: '#9ca3af', gray: '#9ca3af',
  red: '#ef4444', orange: '#f97316', yellow: '#facc15', green: '#22c55e', blue: '#3b82f6', purple: '#a855f7', pink: '#ec4899',
}

const IT = '(?:it|this|everything|the (?:animation|motion|artwork))'
const SLIGHTLY = 'a (?:little )?bit|a little|slightly'
const GREATLY = 'much|a lot|way'
const COLOR = `(#[0-9a-f]{6}|${Object.keys(COLORS).join('|')})`
const only = (pattern: string) => new RegExp(`^(?:${pattern})$`)

const FASTER = only(`(?:(?:make|play) ${IT} |go )?(?:(${SLIGHTLY})|(${GREATLY}))? ?(faster|quicker|slower)`)
const SPEED_UP = only(`(speed|slow) (?:${IT} )?(?:up|down)(?: (?:(${SLIGHTLY})|(${GREATLY})))?`)
const DOUBLE = only(`(?:(?:make|play) ${IT} )?(?:at )?(?:(twice as fast|double (?:the )?speed|2x(?: speed| faster)?)|(half (?:the )?speed|half as fast|twice as slow))`)
const LOOP = only(`(?:make ${IT} )?(?:loop|repeat|keep looping)(?: ${IT})?(?: forever| continuously)?|(?:play|put) ${IT} (?:on|in a) (?:loop|repeat)`)
const ONCE = only(`(?:(?:make ${IT} )?play (?:${IT} )?(?:just |only )?once|(?:stop|don't|do not) (?:loop|looping|repeat|repeating)(?: ${IT})?)`)
const ENERGY = only(`(?:make ${IT} )?(?:(?:${SLIGHTLY}) )?(?:(calmer|gentler|subtler|more subtle)|(livelier|more lively|more energetic))`)
const WAIT = only('(?:wait|start after|(?:add|set) (?:a )?(?:delay of )?) ?(\\d+(?:\\.\\d+)?) ?s(?:ec(?:ond)?s?)?(?: delay)?(?: before (?:it starts|starting))?')
const NO_WAIT = only('(?:no|remove the) delay')
const BACKGROUND = only(`(?:make|set|turn|change) the background (?:to )?${COLOR}|(?:put ${IT} on|add|use|give ${IT})? ?an? ${COLOR} background|${COLOR} background`)
const NO_BACKGROUND = only('(?:remove|clear) the background|no background|(?:make the background |(?:a )?)transparent(?: background)?')
const PADDING = only(`(?:add |give ${IT} )?(?:(some|more|a little|a bit of|a little more)|(less)) (?:padding|space|room)(?: around ${IT})?`)
const NO_PADDING = only('(?:remove the|no) (?:padding|space around it)')
const PADDING_TO = only('(?:set (?:the )?)?padding (?:to |of )?(\\d+) ?(?:%|percent)')
const USE = /^(?:use|apply|try|switch to|change to) (?:the )?(.+?)(?: (?:preset|animation))?$/

const plain = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

/** A shape as large as the drawing hides any background put behind it. */
function coversBackground(scene: SceneManifest | null): boolean {
  return scene?.nodes.some(node => node.tag !== 'g' && node.tag !== 'text'
    && node.bbox.width >= scene.width * 0.98 && node.bbox.height >= scene.height * 0.98) ?? true
}

type Step = { look: Look; title: string; reply: string }

function setSpeed(look: Look, factor: number): Step {
  const speed = Number(clamp(look.params.speed * factor, 0.25, 4).toFixed(2))
  const title = factor > 1 ? 'Faster' : 'Slower'
  return speed === look.params.speed
    ? { look, title, reply: factor > 1 ? 'It is already at top speed' : 'It is already as slow as it goes' }
    : { look: { ...look, params: { ...look.params, speed } }, title, reply: `It now plays at ${speed}× speed` }
}

function carryOut(request: string, look: Look, scene: SceneManifest | null): Step | null {
  const { params, artwork, customAnimationPlan: plan, activePresetId } = look
  const moving = plan !== null || activePresetId !== null
  const locked = activePresetId !== null && ALWAYS_LOOP.has(activePresetId)
  let m: RegExpMatchArray | null

  if (moving) {
    if ((m = request.match(FASTER))) {
      const amount = m[1] ? 1.15 : m[2] ? 1.75 : 1.3
      return setSpeed(look, m[3] === 'slower' ? 1 / amount : amount)
    }
    if ((m = request.match(SPEED_UP)) && /\bup\b/.test(request) === (m[1] === 'speed')) {
      const amount = m[2] ? 1.15 : m[3] ? 1.75 : 1.3
      return setSpeed(look, m[1] === 'slow' ? 1 / amount : amount)
    }
    if ((m = request.match(DOUBLE))) return setSpeed(look, m[1] ? 2 : 0.5)
    if (LOOP.test(request)) {
      return params.loop === 'loop' || locked
        ? { look, title: 'Loop', reply: 'It already loops' }
        : { look: { ...look, params: { ...params, loop: 'loop' } }, title: 'Loop', reply: 'It now loops' }
    }
    if (ONCE.test(request) && !locked) {
      return params.loop === 'once'
        ? { look, title: 'Play once', reply: 'It already plays once' }
        : { look: { ...look, params: { ...params, loop: 'once' } }, title: 'Play once', reply: 'It now plays once and stops' }
    }
    if ((m = request.match(ENERGY))) {
      const calmer = m[1] !== undefined
      const title = calmer ? 'Calmer' : 'Livelier'
      // Only a plan has movements to resize. A preset is calmer when it is slower.
      if (!plan) return { ...setSpeed(look, calmer ? 0.8 : 1.25), title }
      return { look: { ...look, customAnimationPlan: adjustEnergy(plan, calmer ? 0.75 : 1.3) }, title, reply: `The movements are now ${calmer ? 'smaller' : 'bigger'}` }
    }
    const wait = NO_WAIT.test(request) ? 0 : (m = request.match(WAIT)) ? Number(m[1]) : null
    if (wait !== null && wait <= 2) {
      return { look: { ...look, params: { ...params, delay: wait } }, title: 'Delay', reply: wait ? `It now waits ${wait}s before it starts` : 'It now starts straight away' }
    }
  }

  if ((m = request.match(BACKGROUND)) && !coversBackground(scene)) {
    const name = (m[1] ?? m[2] ?? m[3])!
    return { look: { ...look, artwork: { ...artwork, background: COLORS[name] ?? name } }, title: 'Background', reply: `The background is now ${name}` }
  }
  if (NO_BACKGROUND.test(request) && !coversBackground(scene)) {
    return { look: { ...look, artwork: { ...artwork, background: null } }, title: 'No background', reply: artwork.background ? 'The background is gone' : 'There is no background to remove' }
  }
  const padding = NO_PADDING.test(request) ? 0
    : (m = request.match(PADDING_TO)) ? Number(m[1])
    : (m = request.match(PADDING)) ? clamp(artwork.padding + (m[2] ? -10 : 10), 0, 50)
    : null
  if (padding !== null && padding <= 50) {
    return { look: { ...look, artwork: { ...artwork, padding } }, title: 'Padding', reply: `The padding is ${padding === artwork.padding ? 'already' : 'now'} ${padding}%` }
  }

  if ((m = request.match(USE))) {
    const wanted = plain(m[1])
    const preset = PRESETS.find(p => plain(p.name) === wanted)
    if (preset) return { look: { ...look, activePresetId: preset.id, customAnimationPlan: null }, title: preset.name, reply: `This is ${preset.name}` }
  }
  return null
}

/** Null when any of the request needs the AI. */
export function instantEdit(prompt: string, look: Look, scene: SceneManifest | null): InstantResult | null {
  const requests = prompt.toLowerCase().replace(/’/g, "'").replace(/\s+/g, ' ').trim()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:(?:please|now|just|ok|okay|can you|could you)[ ,]+)+/, '')
    .replace(/[ ,]+(?:please|thanks|thank you)$/, '')
    .split(/ ?[,;] ?(?:and |then )*| and then | and | then /)
  if (requests.length > 4) return null

  let now = look
  const steps: Step[] = []
  for (const request of requests) {
    const step = carryOut(request.trim(), now, scene)
    if (!step) return null
    now = step.look
    steps.push(step)
  }
  return { changed: !sameLook(now, look), look: now, title: steps[0].title, reply: `${steps.map(step => step.reply).join('. ')}.` }
}

/** What people call a movement, and the preset that comes nearest to it. */
const NEAREST: [RegExp, string][] = [
  [/\b(?:draw|drawn|draws|trace|sketch|handwritten|outline)/, 'draw-on'],
  [/\b(?:typewriter|typing|type (?:it )?out)/, 'typewriter'],
  [/\b(?:spin|rotat|turn|whirl|orbit)/, 'spin-loop'],
  [/\b(?:jump|hop|bouncing)/, 'bounce-loop'],
  [/\b(?:bounce|drop|fall|land)/, 'bounce-in'],
  [/\b(?:float|hover|drift|bob|alive|idle)/, 'float-loop'],
  [/\b(?:parallax|depth)/, 'parallax-drift'],
  [/\b(?:wave|wavy|ripple|sway|swish|flow)/, 'wave-path'],
  [/\b(?:shak|jitter|vibrat|rattle)/, 'shake'],
  [/\b(?:wiggl|wobbl|jiggl|notification)/, 'wiggle'],
  [/\b(?:celebrat|tada|attention)/, 'tada'],
  [/\b(?:glow|shine|twinkl|sparkl|shimmer)/, 'glow-pulse'],
  [/\b(?:ping|radar)\b/, 'ping'],
  [/\b(?:puls|breath|heartbeat|throb)/, 'pulse-breathe'],
  [/\b(?:one after another|one by one|each part|stagger|in sequence)/, 'stagger-reveal'],
  [/\b(?:pop|lift|press)/, 'pop-settle'],
  [/\b(?:unfold|elastic|stretch)/, 'elastic-unfold'],
  [/\bflip/, 'flip'],
  [/\b(?:liquid|morph|melt|blob)/, 'liquid-morph'],
  [/\b(?:slide|swipe)/, 'slide-in'],
  [/\b(?:zoom|grow)/, 'zoom-in'],
  [/\b(?:blur|focus)/, 'fade-blur'],
  [/\b(?:fade|ris(?:e|ing)|appear|reveal|entrance|intro)/, 'fade-up-scale'],
]

/** Colours, body parts and "don't" are not things a preset can stand in for. */
const NO_STAND_IN = /colou?r|background|palette|pastel|shade|padding|\b(?:arms?|legs?|eyes?|blink|walk|don't|do not|stop|without|not|no)\b/

/**
 * The preset closest to a request, for when the AI cannot be reached. Null when
 * nothing comes near, or when it would replace motion made for this artwork.
 */
export function standIn(prompt: string, look: Look): InstantResult | null {
  const text = prompt.toLowerCase().replace(/’/g, "'")
  if (look.customAnimationPlan || NO_STAND_IN.test(text)) return null
  // The first movement mentioned is usually the main one.
  const [nearest] = NEAREST.map(([words, id]) => ({ id, at: text.search(words) })).filter(match => match.at >= 0).sort((a, b) => a.at - b.at)
  const preset = nearest && PRESET_MAP.get(nearest.id)
  if (!preset) return null
  const loop = /\b(?:loop|repeat|forever|continuous)/.test(text) ? 'loop' as const : look.params.loop
  const next: Look = { ...look, activePresetId: preset.id, params: { ...look.params, loop } }
  if (sameLook(next, look)) return null
  return { changed: true, look: next, title: preset.name, reply: `The AI is unavailable right now, so this is ${preset.name}, the closest preset. No credit used.` }
}

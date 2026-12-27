/**
 * Makes an exported SVG repeat on its own.
 *
 * In the editor each element plays one pass and a timer restarts the whole
 * drawing. A file has no timer, so the repeat has to live in the CSS. Setting
 * the iteration count to infinite is not enough: elements start at different
 * times, and each would repeat on its own length and drift out of step.
 * Instead every element gets keyframes that last the whole sequence, with its
 * wait before and after written in as holds.
 */

import { animatedElements } from '@/lib/svg/animate'
export interface Keyframe {
  /** 0 to 1 */
  offset: number
  body: string
}

export interface ElementTiming {
  duration: number
  delay: number
  iterations: number
  direction: string
  easing: string
}

/** Reads the @keyframes blocks Reframe writes. */
export function parseKeyframes(css: string): Map<string, Keyframe[]> {
  const found = new Map<string, Keyframe[]>()
  const opener = /@keyframes\s+([\w-]+)\s*\{/g
  let match: RegExpExecArray | null

  while ((match = opener.exec(css))) {
    let depth = 1
    let end = opener.lastIndex
    while (end < css.length && depth > 0) {
      if (css[end] === '{') depth++
      else if (css[end] === '}') depth--
      end++
    }
    const frames: Keyframe[] = []
    for (const [, selectors, body] of css.slice(opener.lastIndex, end - 1).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      for (const raw of selectors.split(',')) {
        const selector = raw.trim()
        const offset = selector === 'from' ? 0 : selector === 'to' ? 1 : parseFloat(selector) / 100
        if (Number.isFinite(offset)) frames.push({ offset, body: body.trim().replace(/;$/, '') })
      }
    }
    // A stable sort keeps source order for repeated offsets.
    found.set(match[1], frames.sort((a, b) => a.offset - b.offset))
    opener.lastIndex = end
  }
  return found
}

const NAMED_CURVES: Record<string, [number, number, number, number]> = {
  'ease': [0.25, 0.1, 0.25, 1],
  'ease-in': [0.42, 0, 1, 1],
  'ease-out': [0, 0, 0.58, 1],
  'ease-in-out': [0.42, 0, 0.58, 1],
}

/** The same curve played backwards, which is what CSS does on a return pass. */
export function reverseEasing(easing: string): string {
  const bezier = easing.match(/cubic-bezier\(([^)]+)\)/)
  const points = NAMED_CURVES[easing.trim()] ?? bezier?.[1].split(',').map(Number)
  if (!points || points.length !== 4 || points.some(n => !Number.isFinite(n))) return easing
  const [x1, y1, x2, y2] = points
  const tidy = (n: number) => Number(n.toFixed(4))
  return `cubic-bezier(${tidy(1 - x2)}, ${tidy(1 - y2)}, ${tidy(1 - x1)}, ${tidy(1 - y1)})`
}

/**
 * Rewrites one element's keyframes to fill a cycle of `cycle` seconds.
 * `restingOpacity` stands in where the first or last frame leaves opacity out:
 * CSS would fill that gap at the end of the longer cycle, which is too late.
 */
export function cycleKeyframes(
  name: string,
  frames: Keyframe[],
  timing: ElementTiming,
  cycle: number,
  restingOpacity = 1,
): string {
  const usesOpacity = frames.some(f => /(^|[;\s])opacity\s*:/.test(f.body))
  const complete = frames.map((frame, i) => {
    const isEdge = i === 0 || i === frames.length - 1
    if (!usesOpacity || !isEdge || /(^|[;\s])opacity\s*:/.test(frame.body)) return frame
    return { ...frame, body: `${frame.body}; opacity: ${restingOpacity}` }
  })

  // A frame can set the pace up to the next one. Playing backwards, that pace
  // belongs to the frame at the other end.
  const PACE = /(^|;)\s*animation-timing-function\s*:\s*([^;]+)/
  const paces = complete.map(frame => frame.body.match(PACE)?.[2].trim() ?? timing.easing)
  const bare = complete.map(frame => ({ ...frame, body: frame.body.replace(PACE, '') }))

  const out: Array<{ at: number; body: string; easing: string }> = []
  for (let pass = 0; pass < timing.iterations; pass++) {
    const backwards = timing.direction === 'reverse'
      || (timing.direction === 'alternate' && pass % 2 === 1)
      || (timing.direction === 'alternate-reverse' && pass % 2 === 0)
    const ordered = backwards
      ? bare.map((f, i) => ({ ...f, offset: 1 - f.offset, easing: reverseEasing(paces[Math.max(0, i - 1)]) })).reverse()
      : bare.map((f, i) => ({ ...f, easing: paces[i] }))
    const start = timing.delay + pass * timing.duration
    for (const frame of ordered) {
      const at = Number((((start + frame.offset * timing.duration) / cycle) * 100).toFixed(4))
      // Where one pass meets the next, the later pass owns the frame.
      if (pass > 0 && out.at(-1)?.at === at) out.pop()
      out.push({ at, body: frame.body, easing: frame.easing })
    }
  }

  if (out.length === 0) return ''
  if (out[0].at > 0) out.unshift({ ...out[0], at: 0 })
  if (out[out.length - 1].at < 100) out.push({ ...out[out.length - 1], at: 100 })

  const body = out
    .map(f => `${f.at}% { ${f.body}; animation-timing-function: ${f.easing} }`)
    .join('\n')
  return `@keyframes ${name} {\n${body}\n}\n`
}

const seconds = (value: string): number => {
  const n = parseFloat(value)
  if (!Number.isFinite(n)) return 0
  return /ms\s*$/.test(value) ? n / 1000 : n
}

/**
 * How solid each element is when nothing moves it, wherever that is set: an
 * attribute, its own style or a rule in the file.
 */
function restingOpacities(clone: SVGSVGElement, elements: SVGElement[]): number[] {
  const host = document.createElement('div')
  host.hidden = true
  host.innerHTML = '<style>[data-rf-still] * { animation: none !important }</style>'
  host.setAttribute('data-rf-still', '')
  host.append(clone)
  document.body.append(host)
  const found = elements.map(el => {
    const opacity = parseFloat(getComputedStyle(el).opacity)
    return Number.isFinite(opacity) ? opacity : 1
  })
  host.remove()
  clone.remove()
  return found
}

/** Applies the above to a cloned SVG. `cycle` is in seconds. */
export function makeSelfLooping(clone: SVGSVGElement, cycle: number): void {
  const styleEl = clone.querySelector<SVGStyleElement>('style[data-rf]')
  if (!styleEl) return
  const keyframes = parseKeyframes(styleEl.textContent ?? '')
  // Elements that share the same motion and timing share one block.
  const written = new Map<string, string>()
  let css = ''

  const elements = animatedElements(clone)
  const opacities = restingOpacities(clone, elements)

  elements.forEach((el, i) => {
    const style = el.style
    if (style.animationIterationCount === 'infinite') return // already repeats
    const frames = keyframes.get(style.animationName)
    if (!frames?.length) return

    const timing: ElementTiming = {
      duration: seconds(style.animationDuration),
      delay: parseFloat(el.getAttribute('data-rf-delay') ?? '0') || 0,
      iterations: parseFloat(style.animationIterationCount) || 1,
      direction: style.animationDirection || 'normal',
      easing: style.animationTimingFunction || 'ease',
    }
    const resting = opacities[i]
    const key = JSON.stringify([style.animationName, timing, resting])
    let name = written.get(key)
    if (!name) {
      name = `rf-loop-${written.size}`
      written.set(key, name)
      css += cycleKeyframes(name, frames, timing, cycle, resting)
    }
    style.animation = `${name} ${Number(cycle.toFixed(3))}s linear 0s infinite normal both`
  })

  styleEl.textContent += `\n${css}`
}

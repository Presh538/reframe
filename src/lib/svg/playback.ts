import { animatedElements, computeCycleDuration } from './animate'

/**
 * Reads and moves the playhead of the animation on screen.
 *
 * Every part of a sequence starts together and waits out its own delay, so one
 * time fits them all. The part that finishes last is the one to read: the
 * others stop counting earlier.
 */
export interface PlaybackClock {
  /** One complete play, in milliseconds. */
  total: number
  /** Where it is now, or null once the browser has dropped the animation. */
  read: () => number | null
}

const running = (el: Element) => el.getAnimations().filter(a => a instanceof CSSAnimation)

function endOf(animation: Animation): number {
  const end = Number(animation.effect?.getComputedTiming().endTime ?? 0)
  return Number.isFinite(end) ? end : Number.MAX_VALUE
}

export function playbackClock(svg: SVGSVGElement): PlaybackClock | null {
  const elements = animatedElements(svg)
  if (!elements.length) return null
  const total = computeCycleDuration(svg)

  let last: Animation | null = null
  let lastEnd = -1
  for (const animation of elements.flatMap(running)) {
    const end = endOf(animation)
    if (end > lastEnd) { last = animation; lastEnd = end }
  }

  return {
    total,
    read: () => {
      const time = last?.currentTime
      if (time === null || time === undefined) return null
      // Presets that never stop on their own count on past the end.
      return Number(time) > total && lastEnd === Number.MAX_VALUE ? Number(time) % total : Math.min(Number(time), total)
    },
  }
}

/**
 * Puts the clock back to zero, for exporters that step through frames by
 * changing the delay: the browser adds that to the time already played, so a
 * finished animation gave a file that never moved. Returns a way to undo it,
 * with anything that was paused still paused.
 */
export function rewind(svg: SVGSVGElement): () => void {
  const elements = animatedElements(svg)
  const states = elements.map(el => el.style.animationPlayState)
  const times = elements.flatMap(running).map(animation => ({ animation, time: animation.currentTime }))
  for (const { animation } of times) animation.currentTime = 0
  return () => {
    elements.forEach((el, i) => { el.style.animationPlayState = states[i] })
    for (const { animation, time } of times) animation.currentTime = time
  }
}

/** Shows the frame at `ms`. Pause first, or it carries on from there. */
export function seekTo(svg: SVGSVGElement, ms: number): void {
  for (const el of animatedElements(svg)) {
    for (const animation of running(el)) animation.currentTime = ms
  }
}

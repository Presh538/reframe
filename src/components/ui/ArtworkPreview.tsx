'use client'

import { useEffect, useRef, useState } from 'react'
import DOMPurify from 'dompurify'
import { DEFAULT_ARTWORK, type AnimParams, type ArtworkSettings } from '@/types'
import type { AnimationPlan } from '@/lib/custom-animation/schema'
import { applyAnimationPlan } from '@/lib/custom-animation/apply'
import { buildSceneManifest } from '@/lib/custom-animation/scene'
import { getPreset } from '@/lib/presets'
import { clearAnimations, computeCycleDuration, sharpenAtRest, stepToTime } from '@/lib/svg/animate'
import { padFrame, paintArtwork, readFrame, readPaints, setFrame } from '@/lib/svg/artwork'
import { normalizeSvgElement } from '@/lib/svg/sanitize'

/** A breath between plays, so a loop reads as repeats and not as flicker. */
const REST_MS = 700

/**
 * Artwork with an animation, small enough to sit in a grid.
 *
 * It lives in a shadow root: the same artwork is often on screen many times,
 * and its ids, class names and keyframes would otherwise reach each other.
 * At rest it shows one frame, so thirty of these cost nothing until one plays.
 */
export function ArtworkPreview({
  source, presetId, plan = null, params, artwork = DEFAULT_ARTWORK, playing, rest = 'moving',
}: {
  source: string
  presetId: string | null
  plan?: AnimationPlan | null
  params: AnimParams
  /** The background is left to the tile, which it should fill. */
  artwork?: ArtworkSettings
  playing: boolean
  /** The frame shown at rest: mid-motion, to tell styles apart, or the finished artwork. */
  rest?: 'moving' | 'finished'
}) {
  const hostRef = useRef<HTMLSpanElement>(null)
  const [near, setNear] = useState(false)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      setNear(true)
      observer.disconnect()
    }, { rootMargin: '200px' })
    observer.observe(host)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const host = hostRef.current
    if (!host || !near) return
    const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' })
    root.innerHTML = DOMPurify.sanitize(source, {
      USE_PROFILES: { svg: true, svgFilters: true },
      ADD_TAGS: ['style'],
      FORBID_TAGS: ['script', 'foreignObject', 'iframe', 'embed', 'object'],
    })
    const svg = root.querySelector('svg')
    if (!svg) return
    normalizeSvgElement(svg)
    svg.style.height = '100%'
    // Styles that overshoot move past the artwork's own edge; the tile does the cropping.
    svg.style.overflow = 'visible'

    paintArtwork(readPaints(svg), artwork.colors)
    const frame = readFrame(svg)
    setFrame(svg, padFrame(frame, artwork.padding))

    const apply = () => {
      clearAnimations(svg)
      setFrame(svg, frame)
      // Without a style flush the browser sees no change and does not restart.
      void svg.getBoundingClientRect()
      if (plan) {
        buildSceneManifest(svg)
        applyAnimationPlan(svg, plan, params)
      } else if (presetId) {
        getPreset(presetId)?.apply(svg, params)
      }
      sharpenAtRest(svg)
      setFrame(svg, padFrame(frame, artwork.padding))
    }

    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      if (playing) {
        const play = () => {
          apply()
          timer = setTimeout(play, computeCycleDuration(svg) + REST_MS)
        }
        play()
      } else if (rest === 'moving') {
        apply()
        stepToTime(svg, computeCycleDuration(svg) / 1000 * 0.45)
      }
    } catch {
      // A plan that no longer fits its artwork: the still artwork is enough.
      clearAnimations(svg)
    }
    return () => clearTimeout(timer)
  }, [near, source, presetId, plan, params, artwork, playing, rest])

  // Playing rebuilds the artwork. If it took the pointer, a press would land on
  // an element that is gone by the release, and the click would be lost.
  return <span ref={hostRef} aria-hidden="true" style={{ display: 'block', width: '100%', height: '100%', color: '#000', pointerEvents: 'none' }} />
}

/** Whether hovering may start motion that nobody asked for. */
export function useCanAnimateOnHover(): boolean {
  const [allowed, setAllowed] = useState(false)
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: no-preference)')
    const update = () => setAllowed(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return allowed
}

'use client'

import { ArrowCounterClockwiseIcon, PauseIcon, PlayIcon } from '@phosphor-icons/react/ssr'
import { useCallback, useEffect, useRef, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { Button } from '@/components/ui/Button'
import { SPRING } from '@/lib/motion'
import { liveSvgRef, selectCanPlay, useEditorStore } from '@/lib/store/editor'
import { playbackClock, seekTo, type PlaybackClock } from '@/lib/svg/playback'
import styles from './Timeline.module.css'

const seconds = (ms: number) => (ms / 1000).toFixed(2)

/**
 * Play, restart, and a timeline to drag. The playhead is moved directly rather
 * than through React, so playing never re-renders the editor. `children` go at
 * the end of the bar.
 */
export function Timeline({ children }: { children?: ReactNode }) {
  const isPlaying = useEditorStore(s => s.isPlaying)
  const canPlay = useEditorStore(selectCanPlay)
  const setPlaying = useEditorStore(s => s.setPlaying)
  const restartAnimation = useEditorStore(s => s.restartAnimation)
  // Anything here gives the artwork a new animation, with its own length.
  const svgSource = useEditorStore(s => s.svgSource)
  const presetId = useEditorStore(s => s.activePresetId)
  const plan = useEditorStore(s => s.customAnimationPlan)
  const params = useEditorStore(s => s.params)
  const restartTick = useEditorStore(s => s.restartTick)

  const clock = useRef<PlaybackClock | null>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const doneRef = useRef<HTMLDivElement>(null)
  const headRef = useRef<HTMLSpanElement>(null)
  const nowRef = useRef<HTMLElement>(null)
  const totalRef = useRef<HTMLSpanElement>(null)
  const dragging = useRef(false)

  const show = useCallback((ms: number) => {
    const total = clock.current?.total ?? 0
    const ratio = total ? Math.min(1, Math.max(0, ms / total)) : 0
    const text = seconds(ms)
    if (doneRef.current) doneRef.current.style.transform = `scaleX(${ratio})`
    if (headRef.current) { headRef.current.style.left = `${ratio * 100}%`; headRef.current.textContent = text }
    if (nowRef.current) nowRef.current.textContent = text
    if (totalRef.current) totalRef.current.textContent = `${seconds(total)}s`
    const track = trackRef.current
    if (track) {
      track.setAttribute('aria-valuenow', text)
      track.setAttribute('aria-valuemax', seconds(total))
      track.setAttribute('aria-valuetext', `${text} of ${seconds(total)} seconds`)
    }
  }, [])

  // Looping starts each part again, which leaves the old clock without a time.
  const readClock = useCallback(() => {
    const svg = liveSvgRef.current
    if (svg && (!clock.current || clock.current.read() === null)) clock.current = playbackClock(svg)
    return clock.current
  }, [])

  useEffect(() => {
    let frame = 0
    const tick = () => {
      const now = readClock()?.read()
      if (!dragging.current && now !== null && now !== undefined) show(now)
      if (isPlaying) frame = requestAnimationFrame(tick)
    }
    // The stage applies the animation in this same commit; read it afterwards.
    clock.current = null
    if (!canPlay) show(0)
    else frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [isPlaying, canPlay, svgSource, presetId, plan, params, restartTick, show, readClock])

  const seek = (ms: number) => {
    const svg = liveSvgRef.current
    const total = readClock()?.total
    if (!svg || !total) return
    const to = Math.min(total, Math.max(0, ms))
    seekTo(svg, to)
    show(to)
  }

  const startDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!canPlay || event.button !== 0) return
    event.preventDefault()
    const track = event.currentTarget
    // Arrow keys work after a drag, but the ring is only for the keyboard.
    track.focus({ preventScroll: true, focusVisible: false } as FocusOptions)
    const wasPlaying = isPlaying
    dragging.current = true
    setPlaying(false)
    const at = (x: number) => {
      const rect = track.getBoundingClientRect()
      seek(((x - rect.left) / rect.width) * (readClock()?.total ?? 0))
    }
    at(event.clientX)
    const move = (e: PointerEvent) => at(e.clientX)
    const stop = () => {
      dragging.current = false
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
      if (wasPlaying) setPlaying(true)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const current = canPlay ? readClock() : null
    if (!current) return
    const now = current.read() ?? 0
    const to = { ArrowRight: now + 50, ArrowLeft: now - 50, Home: 0, End: current.total }[event.key]
    if (to === undefined) return
    event.preventDefault()
    setPlaying(false)
    seek(to)
  }

  return (
    <motion.section
      className={styles.bar}
      aria-label="Playback"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...SPRING.entrance, delay: 0.05 }}
    >
      <Button
        variant="ghost" iconOnly disabled={!canPlay}
        aria-label={isPlaying ? 'Pause' : 'Play'}
        title={canPlay ? `${isPlaying ? 'Pause' : 'Play'} (Space)` : 'Choose a preset to play'}
        onClick={() => setPlaying(!isPlaying)}
      >
        {isPlaying ? <PauseIcon size={16} weight="fill" aria-hidden="true" /> : <PlayIcon size={16} weight="fill" aria-hidden="true" />}
      </Button>
      <Button variant="ghost" iconOnly disabled={!canPlay} aria-label="Restart" title="Restart (R)" onClick={restartAnimation}>
        <ArrowCounterClockwiseIcon size={16} aria-hidden="true" />
      </Button>
      <span className={styles.time}><b ref={nowRef}>0.00</b> / <span ref={totalRef}>0.00s</span></span>
      <div
        ref={trackRef}
        className={styles.track}
        role="slider"
        tabIndex={canPlay ? 0 : -1}
        aria-label="Playhead"
        aria-disabled={!canPlay || undefined}
        aria-valuemin={0}
        aria-valuemax={0}
        aria-valuenow={0}
        onPointerDown={startDrag}
        onKeyDown={onKeyDown}
      >
        <div className={styles.line} />
        <div ref={doneRef} className={styles.done} />
        <span ref={headRef} className={styles.head}>0.00</span>
      </div>
      {children}
    </motion.section>
  )
}

'use client'

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import styles from './Slider.module.css'

const THUMB_W = 12

/** `onChange` runs when the handle is let go, so dragging never restarts the animation. */
export function Slider({ label, value, min, max, step, format, onChange, disabled = false }: {
  label: string
  value: number
  min: number
  max: number
  step: number
  format: (value: number) => string
  onChange: (value: number) => void
  disabled?: boolean
}) {
  const trackRef = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)
  const [local, setLocal] = useState(value)

  // Follow outside changes, such as another style, but not during a drag.
  useEffect(() => { if (!dragging.current) setLocal(value) }, [value])

  const snap = useCallback(
    (raw: number) => Math.round(Math.max(min, Math.min(max, raw)) / step) * step,
    [min, max, step],
  )

  const valueAt = useCallback((clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect()
    if (!rect) return min
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left - THUMB_W / 2) / (rect.width - THUMB_W)))
    return snap(ratio * (max - min) + min)
  }, [max, min, snap])

  const startDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled) return
    event.preventDefault()
    event.currentTarget.focus({ preventScroll: true })
    dragging.current = true
    setLocal(valueAt(event.clientX))
    const move = (e: PointerEvent) => setLocal(valueAt(e.clientX))
    const stop = () => {
      dragging.current = false
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
    }
    const up = (e: PointerEvent) => { stop(); const next = valueAt(e.clientX); setLocal(next); onChange(next) }
    const cancel = () => { stop(); setLocal(value) }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return
    const next = { ArrowRight: local + step, ArrowUp: local + step, ArrowLeft: local - step, ArrowDown: local - step, Home: min, End: max }[event.key]
    if (next === undefined) return
    event.preventDefault()
    setLocal(snap(next))
    onChange(snap(next))
  }

  const ratio = (local - min) / (max - min)
  const at = `${ratio} * (100% - ${THUMB_W}px)`

  return (
    <div
      ref={trackRef}
      className={styles.track}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-disabled={disabled || undefined}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={local}
      aria-valuetext={format(local)}
      onPointerDown={startDrag}
      onKeyDown={onKeyDown}
    >
      <div className={styles.fill} style={{ width: `calc(${at} + ${THUMB_W}px)` }} />
      <div className={styles.thumb} style={{ left: `calc(${at})` }} />
      {/* Moves to the other side when the handle would cover it. */}
      <span className={styles.value} style={ratio > 0.7 ? { left: 12 } : { right: 12 }}>{format(local)}</span>
    </div>
  )
}

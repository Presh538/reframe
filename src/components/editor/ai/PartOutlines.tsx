'use client'

import { useEffect, useRef } from 'react'
import { findPart, type Part } from '@/lib/custom-animation/parts'
import { liveSvgRef } from '@/lib/store/editor'
import { useAiStore } from '@/lib/store/ai'
import styles from './PartOutlines.module.css'

/** Frames around the chosen parts and the one pointed at. They follow the parts as they move. */
export function PartOutlines({ hovered }: { hovered: Part | null }) {
  const parts = useAiStore(s => s.parts)
  const hint = useAiStore(s => s.hint)
  const pointed = hint ?? hovered?.id ?? null
  const shown = [
    ...parts.map(part => ({ ...part, chosen: true })),
    ...(pointed && !parts.some(p => p.id === pointed) ? [{ id: pointed, name: '', chosen: false }] : []),
  ]
  const boxRef = useRef<HTMLDivElement>(null)
  const ids = shown.map(p => p.id).join(' ')

  useEffect(() => {
    if (!ids) return
    let frame = 0
    const follow = () => {
      const box = boxRef.current
      const svg = liveSvgRef.current
      if (box) {
        const origin = box.getBoundingClientRect()
        for (const outline of box.children as HTMLCollectionOf<HTMLElement>) {
          const rect = svg && findPart(svg, outline.dataset.part!)?.getBoundingClientRect()
          outline.hidden = !rect || (!rect.width && !rect.height)
          if (!rect || outline.hidden) continue
          outline.style.transform = `translate(${rect.left - origin.left - 3}px, ${rect.top - origin.top - 3}px)`
          outline.style.width = `${rect.width + 6}px`
          outline.style.height = `${rect.height + 6}px`
        }
      }
      frame = requestAnimationFrame(follow)
    }
    follow()
    return () => cancelAnimationFrame(frame)
  }, [ids])

  return (
    <div ref={boxRef} className={styles.box} aria-hidden="true">
      {shown.map(part => (
        <div key={part.id} data-part={part.id} data-chosen={part.chosen || undefined} className={styles.outline} hidden>
          {part.chosen && <span>{part.name}</span>}
        </div>
      ))}
    </div>
  )
}

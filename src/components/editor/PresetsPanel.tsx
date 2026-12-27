'use client'

import { CaretRightIcon, CheckIcon, MagnifyingGlassIcon, SidebarSimpleIcon, XIcon } from '@phosphor-icons/react/ssr'
import Link from 'next/link'
import { Fragment, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { Button, CloseButton } from '@/components/ui/Button'
import { SHEET, SPRING } from '@/lib/motion'
import { CATEGORIES, PRESETS } from '@/lib/presets'
import { useEditorStore } from '@/lib/store/editor'
import type { PresetCategory } from '@/types'
import layoutStyles from './EditorLayout.module.css'
import styles from './Panel.module.css'
import { PresetIcon } from './PresetIcon'

/** Left of the canvas: choose the animation. Folds down to the logo. */
export function PresetsPanel({ open, onToggle, sheet = false }: { open: boolean; onToggle: () => void; /** Over the lower half of a phone. */ sheet?: boolean }) {
  if (sheet) {
    return (
      <motion.div className={layoutStyles.presets} data-buttons="canvas" {...SHEET}>
        <section className={`${styles.card} ${styles.sheet}`} aria-label="Presets">
          <PresetList end={<CloseButton onClick={onToggle} />} />
        </section>
      </motion.div>
    )
  }
  const label = open ? 'Hide presets' : 'Show presets'
  return (
    <motion.div
      className={layoutStyles.presets}
      data-buttons="canvas"
      initial={{ opacity: 0, x: -14 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ ...SPRING.entrance, delay: 0.04 }}
    >
      <section className={styles.card} aria-label="Presets">
        <div className={styles.head}>
          <Link href="/projects" className={styles.brand} aria-label="Reframe, your projects">
            <img src="/figma-icons/reframe-mark.svg" alt="" width={22} height={22} />
            <img src="/figma-icons/reframe-wordmark.svg" alt="" width={50} height={10} />
          </Link>
          {open && <span className={styles.beta}>Beta</span>}
          <Button variant="ghost" size="sm" iconOnly className={`${styles.push} ${styles.fold}`} aria-expanded={open} aria-label={label} title={label} onClick={onToggle}>
            <SidebarSimpleIcon size={16} aria-hidden="true" />
          </Button>
        </div>
        {open && <PresetList />}
      </section>
    </motion.div>
  )
}

function PresetList({ end }: { /** After the search field. */ end?: ReactNode }) {
  const hasFile = useEditorStore(s => s.svgSource !== null)
  const activeId = useEditorStore(s => s.activePresetId)
  const plan = useEditorStore(s => s.customAnimationPlan)
  const setActivePreset = useEditorStore(s => s.setActivePreset)
  const restartAnimation = useEditorStore(s => s.restartAnimation)

  const [query, setQuery] = useState('')
  const activePreset = PRESETS.find(p => p.id === activeId)
  /** One category at a time, so the panel stays short. */
  const [openCategory, setOpenCategory] = useState<PresetCategory | null>(activePreset?.category ?? null)
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Undo, or opening a project, can choose a preset that is out of sight.
  const activeCategory = activePreset?.category
  useEffect(() => { if (activeCategory) setOpenCategory(activeCategory) }, [activeId, activeCategory])
  useEffect(() => {
    listRef.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [activeId, plan, openCategory])

  const words = query.trim().toLowerCase()
  const found = PRESETS.filter(p => `${p.name} ${p.category} ${p.description}`.toLowerCase().includes(words))
  const groups = CATEGORIES
    .map(category => ({ category, presets: found.filter(p => p.category === category) }))
    .filter(group => group.presets.length > 0)

  const pick = (id: string) => (id === activeId ? restartAnimation() : setActivePreset(id))
  const clear = () => { setQuery(''); inputRef.current?.focus() }

  const step = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const items = [...(listRef.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])]
    const at = items.indexOf(document.activeElement as HTMLButtonElement)
    const next = at + (event.key === 'ArrowDown' ? 1 : -1)
    if (next < 0) inputRef.current?.focus()
    else items[Math.min(next, items.length - 1)]?.focus()
  }

  return (
    <div style={{ display: 'contents' }} onKeyDown={step}>
      <div className={styles.searchRow}>
      <div className={styles.search}>
        <MagnifyingGlassIcon size={14} aria-hidden="true" />
        <input
          ref={inputRef}
          value={query}
          placeholder="Search presets"
          aria-label="Search presets"
          disabled={!hasFile}
          onChange={event => setQuery(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Escape') setQuery('')
            const first = groups[0]?.presets[0]
            if (event.key === 'Enter' && words && first) pick(first.id)
          }}
        />
        {query && (
          <button type="button" className={styles.clear} aria-label="Clear search" onClick={clear}><XIcon size={12} aria-hidden="true" /></button>
        )}
      </div>
      {end}
      </div>
      <div ref={listRef} className={`${styles.list} scrollbar-thin`}>
        {plan && !words && (
          <>
            <span className={styles.group}>Made for this artwork</span>
            <Item label={plan.name} active icon={<img src="/figma-icons/ai-logo.svg" alt="" width={16} height={16} />} onClick={restartAnimation} />
          </>
        )}
        {groups.map(({ category, presets }) => (
          <Fragment key={category}>
            {words ? <span className={styles.group}>{category}</span> : (
              <button
                type="button"
                className={styles.category}
                aria-expanded={category === openCategory}
                onClick={() => setOpenCategory(category === openCategory ? null : category)}
              >
                <span>{category}</span>
                {/* Closed, it still says which of its presets is in use. */}
                {category === activeCategory && category !== openCategory && <span className={styles.current}>{activePreset?.name}</span>}
                <span className={styles.count}>{presets.length}</span>
                <CaretRightIcon size={12} aria-hidden="true" />
              </button>
            )}
            {(words || category === openCategory) && presets.map(preset => (
              <Item
                key={preset.id}
                label={preset.name}
                title={preset.description}
                icon={<PresetIcon id={preset.id} />}
                active={preset.id === activeId}
                disabled={!hasFile}
                onClick={() => pick(preset.id)}
              />
            ))}
          </Fragment>
        ))}
        {groups.length === 0 && <p className={styles.none} role="status">No preset matches “{query.trim()}”.</p>}
      </div>
    </div>
  )
}

function Item({ label, title, icon, active, disabled, onClick }: {
  label: string
  title?: string
  icon: ReactNode
  active: boolean
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button type="button" data-icon-row className={styles.item} title={title} aria-pressed={active} disabled={disabled} onClick={onClick}>
      {icon}
      <span>{label}</span>
      {active && <CheckIcon size={14} aria-hidden="true" />}
    </button>
  )
}

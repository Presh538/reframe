'use client'

import { SlidersHorizontalIcon } from '@phosphor-icons/react/ssr'
import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { Button, CloseButton } from '@/components/ui/Button'
import { Segmented } from '@/components/ui/Segmented'
import { Slider } from '@/components/ui/Slider'
import { easingPath } from '@/lib/easing-curve'
import { SHEET, SPRING } from '@/lib/motion'
import { liveSvgRef, selectCanPlay, useEditorStore } from '@/lib/store/editor'
import { computeSequenceDuration } from '@/lib/svg/animate'
import { DEFAULT_ARTWORK, DEFAULT_PARAMS, EASING_CSS, type AnimParams, type EasingType } from '@/types'
import { ArtworkSettings } from './ArtworkSettings'
import { Row } from './PanelRow'
import layoutStyles from './EditorLayout.module.css'
import styles from './Panel.module.css'

const EASING_NAMES: Record<EasingType, string> = {
  'linear':      'Linear',
  'ease':        'Ease',
  'ease-in':     'Ease In',
  'ease-out':    'Ease Out',
  'ease-in-out': 'Ease In Out',
  'spring':      'Spring',
  'back':        'Back',
  'snappy':      'Snappy',
}
const EASINGS = Object.keys(EASING_NAMES) as EasingType[]

type Tab = 'motion' | 'artwork'
const TABS = [{ value: 'motion', label: 'Motion' }, { value: 'artwork', label: 'Artwork' }] as const

/** Right of the canvas: adjust the animation that was chosen on the left, and the artwork itself. */
export function MotionPanel({ open, onToggle, sheet }: { open: boolean; onToggle: () => void; /** Over the lower half of a phone, showing this. */ sheet?: Tab }) {
  const params = useEditorStore(s => s.params)
  const resetParams = useEditorStore(s => s.resetParams)
  const artwork = useEditorStore(s => s.artwork)
  const updateArtwork = useEditorStore(s => s.updateArtwork)
  const [ownTab, setTab] = useState<Tab>('motion')
  const tab = sheet ?? ownTab
  const changed = tab === 'motion'
    ? (Object.keys(DEFAULT_PARAMS) as (keyof AnimParams)[]).some(key => params[key] !== DEFAULT_PARAMS[key])
    : artwork.background !== null || artwork.padding > 0 || Object.keys(artwork.colors).length > 0
  const reset = () => (tab === 'motion' ? resetParams() : updateArtwork(DEFAULT_ARTWORK))
  const label = open ? 'Hide settings' : 'Show settings'
  const resetButton = changed && (
    <Button variant="ghost" size="sm" className={styles.push} title={tab === 'motion' ? 'Back to the starting settings' : 'Back to the original artwork'} onClick={reset}>Reset</Button>
  )

  if (sheet) {
    const title = TABS.find(t => t.value === sheet)!.label
    return (
      <motion.div className={layoutStyles.motion} data-buttons="canvas" {...SHEET}>
        <section className={`${styles.card} ${styles.sheet}`} aria-label={title}>
          <div className={styles.head}>
            <h2 className={styles.sheetTitle}>{title}</h2>
            {resetButton}
            <CloseButton onClick={onToggle} className={changed ? undefined : styles.push} />
          </div>
          <div className={`${styles.settings} scrollbar-thin`}>
            {tab === 'motion' ? <MotionSettings params={params} /> : <ArtworkSettings />}
          </div>
        </section>
      </motion.div>
    )
  }

  return (
    <motion.div
      className={layoutStyles.motion}
      data-buttons="canvas"
      data-motion-panel
      initial={{ opacity: 0, x: 14 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 14 }}
      transition={SPRING.entrance}
    >
      <section className={styles.card} aria-label="Settings">
        <div className={styles.head} style={{ padding: open ? '0 4px 0 3px' : 4 }}>
          {open && <div className={styles.tabs}><Segmented label="Settings" options={TABS} value={tab} onChange={setTab} panelId="settings" /></div>}
          {open && resetButton}
          <Button
            variant="ghost" size="sm" iconOnly
            className={`${styles.fold} ${open && !changed ? styles.push : ''}`}
            aria-expanded={open} aria-label={label} title={label} onClick={onToggle}
          >
            <SlidersHorizontalIcon size={16} aria-hidden="true" />
          </Button>
        </div>
        {open && (
          <div className={`${styles.settings} scrollbar-thin`} role="tabpanel" id="settings" aria-labelledby={`settings-tab-${tab}`}>
            {tab === 'motion' ? <MotionSettings params={params} /> : <ArtworkSettings />}
          </div>
        )}
      </section>
    </motion.div>
  )
}

function MotionSettings({ params }: { params: AnimParams }) {
  const updateParam = useEditorStore(s => s.updateParam)
  const set = <K extends keyof AnimParams>(key: K) => (value: AnimParams[K]) => updateParam(key, value)

  return (
    <>
      <div className={styles.rows}>
        <Row label="Duration"><Duration speed={params.speed} onChange={set('speed')} /></Row>
        <Row label="Delay">
          <Slider label="Delay" value={params.delay} min={0} max={2} step={0.1} format={v => `${v.toFixed(1)}s`} onChange={set('delay')} />
        </Row>
        <Row label="Repeat">
          <Segmented
            label="Repeat"
            options={[{ value: 'once', label: 'Once' }, { value: 'loop', label: 'Loop' }, { value: 'bounce', label: 'Bounce' }]}
            value={params.loop}
            onChange={set('loop')}
          />
        </Row>
        <Row label="Direction">
          <Segmented
            label="Direction"
            options={[{ value: 'in', label: 'In' }, { value: 'out', label: 'Out' }, { value: 'in-out', label: 'Both' }]}
            value={params.direction}
            onChange={set('direction')}
          />
        </Row>
        <Row label="Target">
          <Segmented
            label="Target"
            options={[{ value: 'all', label: 'All' }, { value: 'groups', label: 'Groups' }, { value: 'paths', label: 'Paths' }]}
            value={params.scope}
            onChange={set('scope')}
          />
        </Row>
      </div>
      <Easing value={params.easing} onChange={set('easing')} />
    </>
  )
}

/** Seconds one pass takes at normal speed, without the delay. Null until something is animated. */
function useNaturalLength(): number | null {
  const canPlay = useEditorStore(selectCanPlay)
  const svgSource = useEditorStore(s => s.svgSource)
  const presetId = useEditorStore(s => s.activePresetId)
  const plan = useEditorStore(s => s.customAnimationPlan)
  const params = useEditorStore(s => s.params)
  const [length, setLength] = useState<number | null>(null)

  useEffect(() => {
    if (!canPlay) { setLength(null); return }
    // The stage applies the animation in this same commit; measure it afterwards.
    const frame = requestAnimationFrame(() => {
      const svg = liveSvgRef.current
      if (svg) setLength(+((computeSequenceDuration(svg) / 1000 - params.delay) * params.speed).toFixed(2))
    })
    return () => cancelAnimationFrame(frame)
  }, [canPlay, svgSource, presetId, plan, params])

  return length
}

/**
 * Speed, shown as the time it gives. The slider moves in doublings, from a
 * quarter to four times the preset's own length, so that length is the middle.
 */
function Duration({ speed, onChange }: { speed: number; onChange: (speed: number) => void }) {
  const length = useNaturalLength()
  const seconds = (doublings: number) => Math.max(0.01, +((length ?? 0) * 2 ** doublings).toFixed(2))
  return (
    <Slider
      label="Duration"
      value={-Math.log2(speed)} min={-2} max={2} step={0.1}
      format={doublings => (length ? `${seconds(doublings).toFixed(2)}s` : '–')}
      // Work back from the seconds shown, so the time is the one that was picked.
      onChange={doublings => { if (length) onChange(Math.min(4, Math.max(0.25, length / seconds(doublings)))) }}
      disabled={!length}
    />
  )
}

function Easing({ value, onChange }: { value: EasingType; onChange: (value: EasingType) => void }) {
  const [pointed, setPointed] = useState<EasingType | null>(null)
  const shown = pointed ?? value
  return (
    <div className={styles.rows}>
      <div className={styles.easingHead}><span>Easing</span><span>{EASING_NAMES[shown]}</span></div>
      <svg className={styles.plot} viewBox="0 0 240 96" aria-hidden="true">
        <line x1="16" y1="74" x2="224" y2="74" />
        <line x1="16" y1="22" x2="224" y2="22" />
        <path d={easingPath(shown, 16, 74, 192, 22)} />
        {/* Moves the way the artwork would. */}
        <circle key={shown} className={styles.dot} style={{ animationTimingFunction: EASING_CSS[shown] }} cx="214" cy="74" r="5" />
      </svg>
      <div className={styles.curves} role="group" aria-label="Easing" onPointerLeave={() => setPointed(null)}>
        {EASINGS.map(id => (
          <button
            key={id}
            type="button"
            className={styles.curve}
            aria-label={EASING_NAMES[id]}
            title={EASING_NAMES[id]}
            aria-pressed={id === value}
            onClick={() => onChange(id)}
            onPointerEnter={() => setPointed(id)}
            onFocus={() => setPointed(id)}
            onBlur={() => setPointed(null)}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" aria-hidden="true">
              <path d={easingPath(id, 2, 13, 14, 3)} />
            </svg>
          </button>
        ))}
      </div>
    </div>
  )
}

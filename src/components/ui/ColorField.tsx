'use client'

import { ArrowCounterClockwiseIcon, XIcon } from '@phosphor-icons/react/ssr'
import { useState } from 'react'
import { parseHex } from '@/lib/svg/artwork'
import styles from './ColorField.module.css'

/** A colour to pick from the swatch or type as hex. `onPick` runs for every shade the picker passes. */
export function ColorField({ label, value, onPick, onChange, onClear, clear }: {
  label: string
  /** #rrggbb, or null for none */
  value: string | null
  onPick: (color: string) => void
  onChange: (color: string) => void
  /** Shown as a button at the end when given. */
  onClear?: () => void
  clear?: 'remove' | 'restore'
}) {
  /** What is being typed. Null shows the value. */
  const [draft, setDraft] = useState<string | null>(null)
  const finish = () => {
    const color = draft === null ? null : parseHex(draft)
    if (color && color !== value) onChange(color)
    setDraft(null)
  }
  const clearLabel = clear === 'restore' ? `Restore ${label.toLowerCase()}` : `Remove ${label.toLowerCase()}`

  return (
    <div className={styles.field}>
      <span className={styles.swatch} data-none={value === null || undefined} style={value ? { background: value } : undefined}>
        <input type="color" aria-label={`Pick ${label.toLowerCase()}`} value={value ?? '#ffffff'} onChange={event => onPick(event.target.value)} />
      </span>
      <input
        className={styles.text}
        aria-label={`${label}, hex code`}
        value={draft ?? value?.toUpperCase() ?? ''}
        placeholder="None"
        spellCheck={false}
        autoComplete="off"
        maxLength={9}
        onFocus={event => event.target.select()}
        onChange={event => setDraft(event.target.value)}
        onBlur={finish}
        onKeyDown={event => {
          if (event.key === 'Enter') finish()
          if (event.key === 'Escape') setDraft(null)
        }}
      />
      {onClear && (
        <button type="button" className={styles.clear} aria-label={clearLabel} title={clearLabel} onClick={onClear}>
          {clear === 'restore' ? <ArrowCounterClockwiseIcon size={12} aria-hidden="true" /> : <XIcon size={12} aria-hidden="true" />}
        </button>
      )}
    </div>
  )
}

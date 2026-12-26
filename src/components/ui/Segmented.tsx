'use client'

import type { KeyboardEvent } from 'react'
import styles from './Segmented.module.css'

/**
 * Pick one of a few. With `panelId` the options are tabs for that panel, which
 * should set `aria-labelledby` to `${panelId}-tab-${value}`.
 */
export function Segmented<T extends string>({ label, options, value, onChange, panelId }: {
  label: string
  options: readonly { value: T; label: string; disabled?: boolean }[]
  value: T
  onChange: (value: T) => void
  panelId?: string
}) {
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!panelId || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return
    event.preventDefault()
    const step = event.key === 'ArrowRight' ? 1 : -1
    const next = options[(options.findIndex(o => o.value === value) + step + options.length) % options.length]
    onChange(next.value)
    document.getElementById(`${panelId}-tab-${next.value}`)?.focus()
  }

  return (
    <div className={`${styles.group} ${options.length <= 3 ? styles.even : ''}`} role={panelId ? 'tablist' : 'group'} aria-label={label} onKeyDown={onKeyDown}>
      {options.map(option => {
        const selected = option.value === value
        const semantics = panelId
          ? { role: 'tab', id: `${panelId}-tab-${option.value}`, 'aria-selected': selected, 'aria-controls': panelId, tabIndex: selected ? 0 : -1 }
          : { 'aria-pressed': selected }
        return (
          <button
            key={option.value}
            type="button"
            className={styles.option}
            disabled={option.disabled}
            onClick={() => onChange(option.value)}
            {...semantics}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

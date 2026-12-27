'use client'

import styles from './PhoneTabs.module.css'

export type Sheet = 'presets' | 'motion' | 'artwork'

const TABS: { value: Sheet; label: string }[] = [
  { value: 'presets', label: 'Presets' },
  { value: 'motion', label: 'Motion' },
  { value: 'artwork', label: 'Artwork' },
]

/** On a phone, what the panels hold opens from here as a sheet. Pressing the open one closes it. */
export function PhoneTabs({ value, disabled, onChange }: { value: Sheet | null; disabled: boolean; onChange: (value: Sheet | null) => void }) {
  return (
    <nav className={styles.tabs} aria-label="Edit">
      {TABS.map(tab => (
        <button
          key={tab.value}
          type="button"
          className={styles.tab}
          aria-expanded={tab.value === value}
          disabled={disabled}
          onClick={() => onChange(tab.value === value ? null : tab.value)}
        >
          {tab.label}
        </button>
      ))}
    </nav>
  )
}

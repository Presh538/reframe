import type { ReactNode } from 'react'
import styles from './Panel.module.css'

/** A setting's name with its control beside it. */
export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.row}>
      <span className={styles.label}>{label}</span>
      <div>{children}</div>
    </div>
  )
}

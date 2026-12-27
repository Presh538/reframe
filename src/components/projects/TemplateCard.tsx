'use client'

import { useRouter } from 'next/navigation'
import type { CSSProperties } from 'react'
import { trackLibraryItemSelected } from '@/lib/analytics'
import { EDITOR_PATH } from '@/lib/routes'
import { loadSample, warmEditor } from '@/lib/start/open'
import { sampleLook, sampleMarkup, SAMPLES, type Sample } from '@/lib/start/samples'
import styles from './ProjectCard.module.css'

export const TEMPLATES = SAMPLES.map(sample => ({ sample, html: { __html: sampleMarkup(sample) } }))

/** A moving sample. Opening one starts from a copy, and uses up no free project until it is renamed. */
export function TemplateCard({ sample, html }: { sample: Sample; html: { __html: string } }) {
  const router = useRouter()
  const open = () => {
    loadSample(sample, sampleLook(sample))
    trackLibraryItemSelected({ itemId: sample.id, itemName: sample.name, category: 'sample', source: 'projects' })
    router.push(EDITOR_PATH)
  }
  return (
    <li className={styles.card}>
      <button
        type="button"
        className={`${styles.preview} ${styles.template}`}
        style={{ '--template': sample.background } as CSSProperties}
        aria-label={`Open the ${sample.name} template`}
        onPointerEnter={warmEditor}
        onClick={open}
      >
        <span className={styles.art} aria-hidden="true" dangerouslySetInnerHTML={html} />
      </button>
      <div className={styles.foot}>
        <div className={styles.text}>
          <p className={styles.name}>{sample.name}</p>
          <p className={styles.meta}>Template</p>
        </div>
      </div>
    </li>
  )
}

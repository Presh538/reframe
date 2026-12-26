'use client'

import { useState } from 'react'
import { projectName } from '@/lib/projects/session'
import { useEditorStore } from '@/lib/store/editor'
import styles from './ProjectTitle.module.css'

/** The project's name, renamed in place. */
export function ProjectTitle() {
  const fileName = useEditorStore(s => s.svgFileName)
  const [draft, setDraft] = useState<string | null>(null)
  const name = projectName(fileName)

  const commit = () => {
    const next = draft?.trim()
    setDraft(null)
    // The artwork's id stays as it is, so a Project Pass still covers it.
    if (next && next !== name) useEditorStore.setState({ svgFileName: next })
  }

  return (
    // The hidden copy gives the field the width of its text.
    <label className={styles.title} data-value={draft ?? name}>
      <input
        aria-label="Project name"
        value={draft ?? name}
        maxLength={120}
        size={1}
        spellCheck={false}
        onFocus={event => { setDraft(name); event.target.select() }}
        onChange={event => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={event => {
          if (event.key === 'Enter') event.currentTarget.blur()
          if (event.key === 'Escape') {
            setDraft(null)
            // Let the empty draft land first, or blur would save what was typed.
            const field = event.currentTarget
            requestAnimationFrame(() => field.blur())
          }
        }}
      />
    </label>
  )
}

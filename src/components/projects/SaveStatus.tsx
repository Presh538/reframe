'use client'

import { Button, buttonClass } from '@/components/ui/Button'
import { SignInButton } from '@clerk/nextjs'
import { CheckIcon, WarningCircleIcon } from '@phosphor-icons/react/ssr'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { forgetSignInIntent } from '@/lib/billing/resume'
import { requestUpgrade } from '@/lib/billing/upgrade-prompt'
import { resolveConflict, saveAsCopy, useProjectSession } from '@/lib/projects/session'
import styles from './SaveStatus.module.css'

const CLERK_CONFIGURED = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY)

/** Always says whether the work is safe, and what to do when it is not. */
export function SaveStatus() {
  const status = useProjectSession(s => s.status)
  const problem = useProjectSession(s => s.problem)
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)

  // Two versions of one project need an answer before more work goes into either.
  useEffect(() => setOpen(problem?.code === 'conflict'), [problem?.code])

  useEffect(() => {
    if (!open) return
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent ? event.key === 'Escape' : !wrapRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  if (status === 'none') return null
  if (status === 'example') return <span className={styles.status}>Example, not saved</span>
  if (status === 'signed_out') {
    if (!CLERK_CONFIGURED) return null
    return (
      <SignInButton mode="modal">
        <Button variant="ghost" size="sm" className={styles.signIn} onClick={forgetSignInIntent}>Not saved. Sign in to save</Button>
      </SignInButton>
    )
  }

  if (status !== 'blocked' || !problem) {
    return (
      <span className={styles.status} role="status">
        {status === 'saved' && <CheckIcon size={14} aria-hidden="true" />}
        {status === 'saved' ? 'Saved' : status === 'retrying' ? 'Not saved yet. Trying again' : 'Saving…'}
      </span>
    )
  }

  const act = (action: () => void) => () => { setOpen(false); action() }
  return (
    <div className={styles.wrap} ref={wrapRef}>
      <Button variant="ghost" size="sm" className={styles.attention} aria-label="Not saved" aria-expanded={open} onClick={() => setOpen(value => !value)}>
        <WarningCircleIcon size={14} aria-hidden="true" />
        <span>Not saved</span>
      </Button>
      {open && (
        <div className={styles.card} role="dialog" aria-label="Not saved">
          <p>
            {problem.code === 'conflict'
              ? 'This project was also changed somewhere else. Which version do you want to keep?'
              : problem.message}
          </p>
          <div className={styles.actions}>
            {problem.code === 'conflict' && (
              <>
                <Button variant="primary" onClick={act(() => void resolveConflict('mine'))}>Keep this one</Button>
                <Button onClick={act(() => void resolveConflict('theirs'))}>Open the other</Button>
              </>
            )}
            {(problem.code === 'project_limit' || problem.code === 'read_only') && (
              <>
                <Button variant="primary" onClick={act(() => requestUpgrade('projects'))}>See Pro</Button>
                <Link className={buttonClass()} href="/projects">Your projects</Link>
              </>
            )}
            {(problem.code === 'not_found' || problem.code === 'other_account') && (
              <Button variant="primary" onClick={act(saveAsCopy)}>Save as a new project</Button>
            )}
            {problem.code === 'sign_in' && CLERK_CONFIGURED && (
              <SignInButton mode="modal">
                <Button variant="primary" onClick={forgetSignInIntent}>Sign in</Button>
              </SignInButton>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

'use client'

import { Button, buttonClass } from '@/components/ui/Button'
import { SignInButton } from '@clerk/nextjs'
import Link from 'next/link'
import styles from './OpeningProject.module.css'

const CLERK_CONFIGURED = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY)

/** Covers the empty editor while a saved project is on its way, or says why it is not coming. */
export function OpeningProject({ error, onRetry, onStartNew }: {
  error: { code: string; message: string } | null
  onRetry: () => void
  onStartNew: () => void
}) {
  if (!error) {
    return (
      <div className={styles.cover} role="status">
        <span className={styles.spinner} aria-hidden="true" />
        <p className={styles.message}>Opening your project…</p>
      </div>
    )
  }

  return (
    <div className={styles.cover} role="alert">
      <p className={styles.message}>{error.message}</p>
      <div className={styles.actions}>
        {error.code === 'sign_in' && CLERK_CONFIGURED ? (
          <SignInButton mode="modal"><Button variant="primary" >Sign in</Button></SignInButton>
        ) : error.code === 'not_found' ? (
          <Link href="/projects" className={buttonClass({ variant: 'primary' })}>Your projects</Link>
        ) : (
          <Button variant="primary" onClick={onRetry}>Try again</Button>
        )}
        <Button onClick={onStartNew}>Start something new</Button>
      </div>
    </div>
  )
}

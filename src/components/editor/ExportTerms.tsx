'use client'

import { SignInButton } from '@clerk/nextjs'
import type { ReactElement } from 'react'
import { canWatermark, exportOutlook, type ExportOutlook } from '@/lib/billing/export-rules'
import { FREE_CLEAN_EXPORTS_PER_MONTH, PRICE } from '@/lib/billing/offer'
import { rememberSignInIntent } from '@/lib/billing/resume'
import { requestUpgrade } from '@/lib/billing/upgrade-prompt'
import { useEntitlements } from '@/lib/billing/useEntitlements'
import { useEditorStore } from '@/lib/store/editor'
import styles from './ExportTerms.module.css'

const FORMAT_NAMES: Record<string, string> = { gif: 'GIF', webm: 'WebM', lottie: 'Lottie', svg: 'SVG', css: 'CSS' }

const day = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'long' })

/** The allowance follows the UTC calendar month, so the date is read in UTC. */
function nextResetLabel(): string {
  const now = new Date()
  return new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'long', timeZone: 'UTC' })
    .format(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)))
}

/** What the next export will be, or null while the account is being read. */
export function useExportOutlook(): ExportOutlook | null {
  const { loading, authenticated, unlimitedExports, passes, freeExports } = useEntitlements()
  const artworkId = useEditorStore(s => s.artworkId)
  if (loading) return null
  return exportOutlook({ unlimited: unlimitedExports, authenticated, passes, freeRemaining: freeExports, artworkId })
}

/** The cheapest way out of the free limit on this deployment. */
export function useLowestPrice(): string {
  const { offers } = useEntitlements()
  return offers.includes('project_pass_7d') ? PRICE.projectPass : PRICE.pro
}

/** Opens sign-in, and brings the visitor back to this dialog afterwards. */
export function SignInToExport({ children }: { children: ReactElement }) {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) return children
  return (
    // Capture phase: the note must be written before Clerk opens its modal.
    <span onClickCapture={() => rememberSignInIntent({ type: 'export' })} style={{ display: 'contents' }}>
      <SignInButton mode="modal">{children}</SignInButton>
    </span>
  )
}

export function ExportTerms({ outlook, format }: { outlook: ExportOutlook | null; format: string }) {
  const price = useLowestPrice()
  const name = FORMAT_NAMES[format] ?? format
  const stamped = canWatermark(format)

  if (!outlook) return <div className={styles.terms} aria-hidden="true" />

  switch (outlook.kind) {
    case 'unlimited':
      return null
    case 'free':
      return (
        <div className={styles.terms}>
          <p className={styles.text}>
            <strong>Clean export, no watermark.</strong>{' '}
            {outlook.remaining} of {FREE_CLEAN_EXPORTS_PER_MONTH} free left this month.
          </p>
        </div>
      )
    case 'pass':
    case 'binds_pass':
      return (
        <div className={styles.terms}>
          <p className={styles.text}>
            <strong>Clean export, no watermark.</strong>{' '}
            {outlook.kind === 'pass'
              ? `Your Project Pass covers this artwork until ${day.format(new Date(outlook.until))}.`
              : `This ties your Project Pass to this artwork until ${day.format(new Date(outlook.until))}.`}
          </p>
        </div>
      )
    case 'sign_in':
      return (
        <div className={styles.terms}>
          <p className={styles.text}>
            {stamped
              ? <>This {name} will have a <strong>Reframe watermark</strong>.</>
              : <><strong>{name} needs a free account.</strong> You get {FREE_CLEAN_EXPORTS_PER_MONTH} clean exports a month.</>}
          </p>
          {stamped && (
            <SignInToExport>
              <button type="button" className={styles.action}>Sign in to remove it, free</button>
            </SignInToExport>
          )}
        </div>
      )
    case 'limit':
      return (
        <div className={styles.terms}>
          <p className={styles.text}>
            {stamped
              ? <>Free exports used. This {name} will have a <strong>watermark</strong>.</>
              : <><strong>You’ve used your {FREE_CLEAN_EXPORTS_PER_MONTH} free exports.</strong> New ones on {nextResetLabel()}.</>}
          </p>
          {stamped && (
            <button type="button" className={styles.action} onClick={() => requestUpgrade('export')}>
              Remove it, from {price}
            </button>
          )}
        </div>
      )
  }
}

'use client'

import { SignInButton, useAuth } from '@clerk/nextjs'
import { useCallback, useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { trackPlanSelected, trackUpgradeOfferViewed } from '@/lib/analytics'
import { onReturnToPage, startCheckout } from '@/lib/billing/checkout-client'
import { PRICE, PROJECT_PASS_AI_CREDITS, PROJECT_PASS_DAYS } from '@/lib/billing/offer'
import { rememberSignInIntent } from '@/lib/billing/resume'
import type { UpgradeRequestSource } from '@/lib/billing/upgrade-prompt'
import { useEntitlements } from '@/lib/billing/useEntitlements'
import styles from './UpgradeModal.module.css'
import { useModalDismiss } from './useModalDismiss'
import modalBackdropStyles from './ModalBackdrop.module.css'
import modalSurfaceStyles from './ModalSurface.module.css'

/**
 * Upgrade modal — Figma node 102:1913.
 *
 * Three things to buy, each answering a different moment: a Project Pass for
 * finishing one job, Pro for regular work, and AI credits for running out of
 * generations. It opens on the one that fits what the visitor was doing.
 *
 * Every line names something the code enforces today. Prices come from
 * lib/billing/offer and must match the Polar products behind each
 * `productKey`: Polar is the source of truth at checkout, so a mismatch would
 * show the customer one price and charge another.
 */
type Plan = {
  id: string
  tab: string
  productKey: string
  chip: string
  title: string
  lede: string
  price: string
  meta: [string, string]
  features: string[]
  cta: string
}

const PLANS: Plan[] = [
  {
    id: 'project',
    tab: 'One project',
    productKey: 'project_pass_7d',
    chip: 'PROJECT PASS',
    title: 'Finish it with a',
    lede: 'For one logo, icon or illustration. Pay once and export it every way you need.',
    price: PRICE.projectPass,
    meta: ['one-time', 'no renewal'],
    features: [
      `Unlimited clean exports of one artwork for ${PROJECT_PASS_DAYS} days`,
      'GIF, WebM, Lottie and animated SVG',
      'Revised files with the same name are covered',
      `${PROJECT_PASS_AI_CREDITS} AI generations to use in those ${PROJECT_PASS_DAYS} days`,
      'Secure checkout — we never see your card',
    ],
    cta: 'Get the Project Pass',
  },
  {
    id: 'pro',
    tab: 'Pro monthly',
    productKey: 'pro_monthly',
    chip: 'PRO ✦ Plan',
    title: 'Upgrade to',
    lede: 'For regular work. Every export clean, for as many projects as you like.',
    price: PRICE.pro,
    meta: ['per month', 'billed monthly'],
    features: [
      'Unlimited clean exports of any artwork',
      'GIF, WebM, Lottie and animated SVG',
      '300 AI generations a month',
      'Cancel anytime, access runs to the period end',
      'Secure checkout — we never see your card',
    ],
    cta: 'Upgrade to Pro',
  },
  {
    id: 'credits',
    tab: 'AI credits',
    productKey: 'ai_credits_25',
    chip: '25 CREDITS',
    title: 'Top up with',
    lede: 'More AI generations when you run out. No subscription.',
    price: PRICE.credits,
    meta: ['one-time', 'no renewal'],
    features: [
      '25 AI generations',
      'Credits never expire',
      'Failed generations are never charged',
      'Secure checkout — we never see your card',
    ],
    cta: 'Buy 25 credits',
  },
]

/** The offer that answers each reason for opening this. */
const LEAD: Record<UpgradeRequestSource, string> = {
  export: 'project',
  header: 'pro',
  ai_out_of_credits: 'pro',
  ai_guest_limit: 'pro',
}

export function UpgradeModal({ source, onClose }: { source: UpgradeRequestSource; onClose: () => void }) {
  const { isSignedIn } = useAuth()
  const { offers } = useEntitlements()
  // Only what this deployment can sell. Before the answer arrives, show all.
  const plans = offers.length > 0 ? PLANS.filter((candidate) => offers.includes(candidate.productKey)) : PLANS
  const [planId, setPlanId] = useState(LEAD[source])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  const plan = plans.find((candidate) => candidate.id === planId) ?? plans[0]

  const viewed = useRef(false)
  useEffect(() => {
    if (viewed.current) return
    viewed.current = true
    trackUpgradeOfferViewed({ source, plan: plan.id })
  }, [source, plan.id])

  useModalDismiss(dialogRef, closeRef, onClose)

  const selectPlan = useCallback((id: string) => {
    setPlanId(id)
    // A failure belongs to the plan it happened on, not to the next one.
    setError('')
  }, [])

  // Left/right arrows move between tabs, as a tablist is expected to.
  const onTabKeyDown = useCallback((event: React.KeyboardEvent) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const index = plans.findIndex((candidate) => candidate.id === planId)
    const next = event.key === 'ArrowRight' ? index + 1 : index - 1
    const target = plans[(next + plans.length) % plans.length]
    selectPlan(target.id)
    document.getElementById(`upgrade-tab-${target.id}`)?.focus()
  }, [planId, plans, selectPlan])

  useEffect(() => onReturnToPage(() => setBusy(false)), [])

  const buy = useCallback(async () => {
    setBusy(true)
    setError('')
    trackPlanSelected({ plan: plan.id, source, signedIn: true })
    try {
      // Navigates away on success. Coming back clears `busy`.
      await startCheckout(plan.productKey, source)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'We couldn’t start checkout.')
      setBusy(false)
    }
  }, [plan.id, plan.productKey, source])

  // Checkout opens by itself once they are signed in, so choosing is one step.
  const chooseSignedOut = useCallback(() => {
    trackPlanSelected({ plan: plan.id, source, signedIn: false })
    rememberSignInIntent({ type: 'checkout', productKey: plan.productKey, source })
  }, [plan.id, plan.productKey, source])

  return (
    <motion.div
      className={`${styles.overlay} ${modalBackdropStyles.backdrop}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      // Only a click that starts and ends on the backdrop dismisses, so a
      // drag that ends outside the dialog does not close it by accident.
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}
    >
      <motion.div
        ref={dialogRef}
        className={`${styles.dialog} ${modalSurfaceStyles.surface}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="upgrade-title"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8, scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 300, damping: 28 }}
      >
        <button ref={closeRef} type="button" className={modalSurfaceStyles.close} onClick={onClose} aria-label="Close">
          <img src="/figma-icons/xmark.svg" alt="" width={24} height={24} />
        </button>

        <div className={styles.head}>
          <div className={styles.titleRow}>
            <h2 id="upgrade-title" className={modalSurfaceStyles.title}>{plan.title}</h2>
            <span className={styles.planChip}>{plan.chip}</span>
          </div>
          <p className={styles.lede}>{plan.lede}</p>
        </div>

        <div className={styles.tabs} role="tablist" aria-label="Choose a plan">
          {plans.map((candidate) => {
            const selected = candidate.id === plan.id
            return (
              <button
                key={candidate.id}
                id={`upgrade-tab-${candidate.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls="upgrade-panel"
                tabIndex={selected ? 0 : -1}
                className={`${styles.tab} ${selected ? styles.tabActive : ''}`}
                onClick={() => selectPlan(candidate.id)}
                onKeyDown={onTabKeyDown}
              >
                {candidate.tab}
              </button>
            )
          })}
        </div>

        <div id="upgrade-panel" role="tabpanel" aria-labelledby={`upgrade-tab-${plan.id}`} className={styles.panel}>
          <div className={styles.priceRow}>
            <p className={styles.price}>{plan.price}</p>
            <div className={styles.priceMeta}>
              <span>{plan.meta[0]}</span>
              <span>{plan.meta[1]}</span>
            </div>
          </div>

          <ul className={styles.features}>
            {plan.features.map((feature) => (
              <li key={feature} className={styles.feature}>
                <img src="/figma-icons/check-small.svg" alt="" width={12} height={12} />
                {feature}
              </li>
            ))}
          </ul>
        </div>

        {error && <p className={styles.error} role="alert">{error}</p>}

        {isSignedIn ? (
          <button type="button" className={styles.cta} onClick={buy} disabled={busy}>
            {busy ? 'Opening checkout…' : plan.cta}
          </button>
        ) : (
          <SignInButton mode="modal">
            <button type="button" className={styles.cta} onClick={chooseSignedOut}>{plan.cta}</button>
          </SignInButton>
        )}

        <p className={styles.footnote}>
          {isSignedIn ? '' : 'You’ll sign in first, then go to checkout. '}
          Billed by Polar, our merchant of record. Manage it anytime from your avatar → Billing.
        </p>
      </motion.div>
    </motion.div>
  )
}

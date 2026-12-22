'use client'

import { SignInButton, UserButton, useAuth } from '@clerk/nextjs'
import { CreditCard } from 'lucide-react'
import { AccountBilling, CheckoutFeedback } from './AccountBilling'
import { SignUpWelcome } from './SignUpWelcome'
import { useEffect, useRef } from 'react'
import { startCheckout } from '@/lib/billing/checkout-client'
import { forgetSignInIntent, takeSignInIntent } from '@/lib/billing/resume'
import { refreshEntitlements } from '@/lib/billing/useEntitlements'
import { useToast } from '@/components/ui/Toast'

/**
 * Sign-in affordance for the TopBar.
 *
 * Renders nothing until Clerk is configured, so the editor stays usable — and
 * the bar stays visually unchanged — before authentication is provisioned.
 * The publishable key is the same signal AuthProvider uses to mount
 * ClerkProvider, so the control can never appear without its provider.
 *
 * Uses the useAuth() hook rather than Clerk's <Show> control component: this
 * renders inside TopBar, which is a client component, and <Show> is typed as a
 * server component. The hook also exposes `isLoaded`, which lets the control
 * stay hidden until the session resolves instead of flashing "Sign in" at a
 * user who is already signed in.
 *
 * Note for future edits: <SignedIn>, <SignedOut> and <Protect> were removed in
 * Clerk Core 3 and now throw at render even though they are still exported.
 */
const CLERK_CONFIGURED = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY)

// Matched to the existing TopBar pills: Export stays the only accent-filled
// control, so sign-in reads as secondary on the same surface treatment.
const PILL: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  height: 32,
  padding: '0 12px',
  borderRadius: 999,
  border: 'none',
  background: 'rgba(255,255,255,0.06)',
  backdropFilter: 'blur(17px)',
  WebkitBackdropFilter: 'blur(17px)',
  boxShadow: 'inset 0 1px 2px rgba(255,255,255,0.08)',
  cursor: 'pointer',
  transition: 'background 0.15s',
  fontFamily: 'var(--font-geist-sans), sans-serif',
  fontWeight: 400,
  fontSize: 12,
  letterSpacing: 0.028,
  color: '#D06523',
  whiteSpace: 'nowrap',
}

/**
 * Carries on with whatever someone signed in for: the checkout they had chosen
 * or the export they were about to make. Without it, signing in to buy landed
 * on the editor with the purchase forgotten.
 */
function useResumeAfterSignIn(isSignedIn: boolean | undefined, onOpenExport: () => void) {
  const { toast } = useToast()
  const wasSignedIn = useRef<boolean | undefined>(undefined)

  useEffect(() => {
    if (isSignedIn === undefined) return
    // Signing in or out inside Clerk's modal doesn't reload the page, so the
    // plan and allowance on screen would still be the other state's.
    if (wasSignedIn.current !== undefined && wasSignedIn.current !== isSignedIn) refreshEntitlements()
    wasSignedIn.current = isSignedIn
    if (!isSignedIn) return

    const intent = takeSignInIntent()
    if (intent?.type === 'export') onOpenExport()
    if (intent?.type === 'checkout') {
      toast('Opening checkout…', 'info')
      startCheckout(intent.productKey, intent.source).catch((error: unknown) => {
        toast(error instanceof Error ? error.message : 'We couldn’t start checkout.', 'error')
      })
    }
  }, [isSignedIn, onOpenExport, toast])
}

function AuthControlInner({ onOpenExport }: { onOpenExport: () => void }) {
  const { isLoaded, isSignedIn } = useAuth()
  useResumeAfterSignIn(isSignedIn, onOpenExport)

  // Reserve nothing while resolving: the bar simply looks as it does today.
  if (!isLoaded) return null

  if (isSignedIn) {
    return (
      <>
      <CheckoutFeedback onOpenExport={onOpenExport} />
      {/* Mounted here so it can only run with ClerkProvider above it and a
          resolved session -- the greeting depends on both. */}
      <SignUpWelcome />
      <UserButton
        appearance={{
          elements: {
            // Figma 102:1463: compact avatar aligned to the 32px controls.
            userButtonAvatarBox: { width: 32, height: 32 },
            userButtonTrigger: {
              borderRadius: 40,
              boxShadow: 'inset 0px 2px 4px rgba(57,57,57,0.45)',
            },
          },
        }}
      >
        <UserButton.UserProfilePage label="Billing" url="billing" labelIcon={<CreditCard size={16} />}>
          <AccountBilling />
        </UserButton.UserProfilePage>
      </UserButton>
      </>
    )
  }

  return (
    <SignInButton mode="modal">
      <button
        type="button"
        style={PILL}
        onClick={forgetSignInIntent}
        onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.12)')}
        onMouseLeave={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.06)')}
      >
        Sign in
      </button>
    </SignInButton>
  )
}

export function AuthControl({ onOpenExport }: { onOpenExport: () => void }) {
  // Guarded at the boundary so the Clerk hook is never called without a
  // provider mounted above it.
  if (!CLERK_CONFIGURED) return null
  return <AuthControlInner onOpenExport={onOpenExport} />
}

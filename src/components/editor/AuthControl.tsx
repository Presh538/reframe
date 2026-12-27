'use client'

import { Button } from '@/components/ui/Button'
import { SignInButton, UserButton, useAuth } from '@clerk/nextjs'
import { CreditCardIcon } from '@phosphor-icons/react/ssr'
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

type Props = { onOpenExport: () => void; signIn?: string }

function AuthControlInner({ onOpenExport, signIn = 'Sign in' }: Props) {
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
            // The height of the buttons beside it.
            userButtonAvatarBox: { width: 26, height: 26 },
            userButtonTrigger: {
              borderRadius: 999,
            },
          },
        }}
      >
        <UserButton.UserProfilePage label="Billing" url="billing" labelIcon={<CreditCardIcon size={16} />}>
          <AccountBilling />
        </UserButton.UserProfilePage>
      </UserButton>
      </>
    )
  }

  return (
    <SignInButton mode="modal">
      <Button size="sm" onClick={forgetSignInIntent}>{signIn}</Button>
    </SignInButton>
  )
}

export function AuthControl(props: Props) {
  // Guarded at the boundary so the Clerk hook is never called without a
  // provider mounted above it.
  if (!CLERK_CONFIGURED) return null
  return <AuthControlInner {...props} />
}

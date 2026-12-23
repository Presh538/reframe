/**
 * What the visitor was in the middle of when they left to sign in or pay.
 *
 * Both trips can reload the page. These notes live in sessionStorage so the
 * editor can carry on from the same step, in the same tab, and nowhere else.
 */
import type { UpgradeRequestSource } from '@/lib/billing/upgrade-prompt'

/** Chosen while signed out, to be carried out once signed in. */
export type SignInIntent =
  | { type: 'checkout'; productKey: string; source: UpgradeRequestSource }
  | { type: 'export' }

/** A checkout that was opened, so its return can be recognised. */
export type OpenCheckout = { productKey: string; source: UpgradeRequestSource | 'billing' }

const SIGN_IN_KEY = 'rf-after-sign-in'
const CHECKOUT_KEY = 'rf-open-checkout'

/** Long enough for an email code, short enough not to surprise anyone later. */
const SIGN_IN_WINDOW_MS = 15 * 60 * 1000
const CHECKOUT_WINDOW_MS = 2 * 60 * 60 * 1000

function write(key: string, value: object): void {
  try {
    sessionStorage.setItem(key, JSON.stringify({ ...value, at: Date.now() }))
  } catch { /* storage unavailable: the visitor picks up by hand */ }
}

function take<T>(key: string, maxAgeMs: number): T | null {
  try {
    const raw = sessionStorage.getItem(key)
    if (!raw) return null
    sessionStorage.removeItem(key)
    const value = JSON.parse(raw) as T & { at?: number }
    return typeof value.at === 'number' && Date.now() - value.at < maxAgeMs ? value : null
  } catch {
    return null
  }
}

export const rememberSignInIntent = (intent: SignInIntent) => write(SIGN_IN_KEY, intent)
export const takeSignInIntent = () => take<SignInIntent>(SIGN_IN_KEY, SIGN_IN_WINDOW_MS)
/** Signing in from the header is its own request, not a leftover purchase. */
export const forgetSignInIntent = () => { take(SIGN_IN_KEY, 0) }

export const rememberCheckout = (checkout: OpenCheckout) => write(CHECKOUT_KEY, checkout)
export const takeCheckout = () => take<OpenCheckout>(CHECKOUT_KEY, CHECKOUT_WINDOW_MS)

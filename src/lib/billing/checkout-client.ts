import { trackCheckoutStarted } from '@/lib/analytics'
import { rememberCheckout, type OpenCheckout } from '@/lib/billing/resume'

/**
 * Client-side checkout entry point, shared by the billing panel and the
 * upgrade modal so the two can never drift on validation or idempotency.
 */

/**
 * Checkout and portal URLs come from our own API, but are still checked before
 * navigating: an https URL on Polar's domain only. Subdomains are accepted so
 * production checkout works whichever Polar host it is served from.
 */
export function trustedPolarUrl(raw: unknown): string {
  const url = new URL(String(raw))
  const polarHost = url.hostname === 'polar.sh' || url.hostname.endsWith('.polar.sh')
  if (url.protocol !== 'https:' || !polarHost) throw new Error('Invalid billing destination.')
  return url.toString()
}

/** The checkout being opened, so a double click cannot create two. */
let opening: { productKey: string; done: Promise<void> } | null = null

/**
 * Runs when the visitor presses Back from checkout and the browser restores the
 * page as they left it, with its buttons still saying "Opening checkout…".
 */
export function onReturnToPage(callback: () => void): () => void {
  const listener = (event: PageTransitionEvent) => { if (event.persisted) callback() }
  window.addEventListener('pageshow', listener)
  return () => window.removeEventListener('pageshow', listener)
}

/**
 * Opens Polar checkout for a product. Throws a customer-readable Error on
 * failure; callers surface the message and stay on the page.
 */
export function startCheckout(productKey: string, source: OpenCheckout['source']): Promise<void> {
  if (opening?.productKey === productKey) return opening.done
  const attempt = { productKey, done: openCheckout(productKey, source) }
  opening = attempt
  const release = () => { if (opening === attempt) opening = null }
  attempt.done.then(() => {
    // The page is on its way out. Hold on until it has gone or come back.
    const stop = onReturnToPage(() => { release(); stop() })
    setTimeout(release, 5000)
  }, release)
  return attempt.done
}

async function openCheckout(productKey: string, source: OpenCheckout['source']): Promise<void> {
  const response = await fetch('/api/billing/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ productKey, idempotencyKey: crypto.randomUUID() }),
  })
  const body = await response.json().catch(() => ({}))
  // 409 carries a customer-readable reason (e.g. already subscribed).
  if (!response.ok) throw new Error(body.error ?? 'We couldn’t start checkout. Please try again.')
  const destination = trustedPolarUrl(body.checkoutUrl)
  rememberCheckout({ productKey, source })
  trackCheckoutStarted({ productKey, source })
  window.location.assign(destination)
}

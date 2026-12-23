import 'server-only'
import type { Order } from '@polar-sh/sdk/models/components/order.js'
import { getPostHogClient } from '@/lib/posthog-server'

/**
 * Counts a paid order from Polar's webhook. The browser's purchase_completed is
 * only sent if the buyer comes back to the site, so it misses anyone who closes
 * the tab after paying.
 *
 * Carries what was bought and nothing about who bought it. Polar can report one
 * order several times: the order's own id and date make every copy the same
 * event, which PostHog then counts once.
 */
export function paidOrderEvent(order: Order) {
  if (!order.paid || order.refundedAmount > 0) return null
  const productKey = order.metadata.product_key
  return {
    distinctId: 'server_billing',
    event: 'order_paid',
    uuid: order.id,
    timestamp: order.createdAt,
    properties: {
      productKey: typeof productKey === 'string' ? productKey : null,
      netAmount: order.netAmount / 100,
      currency: order.currency.toUpperCase(),
      // Tells a first purchase from a renewal.
      billingReason: order.billingReason,
      $process_person_profile: false,
    },
  }
}

/** Never throws: a payment must not fail because analytics did. */
export async function trackPaidOrder(order: Order): Promise<void> {
  // Sandbox orders are not sales.
  if (process.env.POLAR_SERVER !== 'production') return
  try {
    const event = paidOrderEvent(order)
    if (event) await getPostHogClient()?.captureImmediate(event)
  } catch { /* non-critical */ }
}

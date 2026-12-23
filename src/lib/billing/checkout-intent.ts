import 'server-only'
import { and, eq, gt, inArray, or } from 'drizzle-orm'
import { getDatabase } from '@/lib/db/client'
import { checkoutIntents, creditAccounts, subscriptions } from '@/lib/db/schema'

const isCurrentSubscription = (userId: string) => and(eq(subscriptions.userId, userId), or(
  eq(subscriptions.status, 'paused'), and(inArray(subscriptions.status, ['active', 'trialing', 'past_due']),
    gt(subscriptions.currentPeriodEnd, new Date()))))

export async function prepareCheckoutIntent(userId: string, productKey: string, idempotencyKey: string) {
  return getDatabase().transaction(async tx => {
    await tx.select().from(creditAccounts).where(eq(creditAccounts.userId, userId)).for('update').limit(1)
    const [existing] = await tx.select().from(checkoutIntents).where(and(eq(checkoutIntents.userId, userId),
      eq(checkoutIntents.idempotencyKey, idempotencyKey))).limit(1)
    if (existing) {
      if (existing.productKey !== productKey) return { error: 'Checkout reference belongs to another product' }
      return { existing }
    }
    if (['pro_monthly', 'pro_yearly'].includes(productKey)) {
      const [current] = await tx.select().from(subscriptions).where(isCurrentSubscription(userId)).limit(1)
      if (current) return { error: 'You already have a subscription. Use Account → Billing to manage it.' }
      const [open] = await tx.select().from(checkoutIntents).where(and(eq(checkoutIntents.userId, userId),
        inArray(checkoutIntents.productKey, ['pro_monthly', 'pro_yearly']), inArray(checkoutIntents.status, ['pending', 'open']))).limit(1)
      // One at a time, so nobody can pay for two subscriptions. The caller asks
      // Polar what became of it: see resolveOpenCheckout.
      if (open) return { open }
    }
    const [createdIntent] = await tx.insert(checkoutIntents).values({ userId, productKey, idempotencyKey }).returning()
    return { createdIntent }
  })
}

type CheckoutIntent = typeof checkoutIntents.$inferSelect

export type ProviderCheckout = { status: string; url: string; expiresAt: Date }

export type OpenCheckoutResult =
  | { action: 'reuse'; url: string }
  /** The old checkout is finished with. Prepare a new one. */
  | { action: 'retry' }
  | { action: 'refuse'; message: string }

/** Creating a checkout times out after 10 seconds, so older than this it died. */
const CREATION_WINDOW_MS = 60 * 1000
/** Polar keeps a checkout payable for 24 hours. */
const CHECKOUT_LIFETIME_MS = 25 * 60 * 60 * 1000

async function finishIntent(intent: CheckoutIntent, status: 'succeeded' | 'expired' | 'failed') {
  await getDatabase().update(checkoutIntents).set({ status, updatedAt: new Date() }).where(and(
    eq(checkoutIntents.id, intent.id), inArray(checkoutIntents.status, ['pending', 'open'])))
}

/**
 * Decides what to do when someone wants a subscription and an earlier checkout
 * is still open on our side. Going back from checkout leaves it that way until
 * Polar reports it expired a day later, and that message can be missed.
 *
 * Errors from the provider are left to the caller: without an answer from Polar
 * it is not safe to start a second checkout.
 */
export async function resolveOpenCheckout(
  open: CheckoutIntent,
  productKey: string,
  provider: {
    /** Null when Polar has no such checkout. */
    getCheckout: (id: string) => Promise<ProviderCheckout | null>
    syncSubscriptions: (userId: string) => Promise<unknown>
  },
  now = new Date(),
): Promise<OpenCheckoutResult> {
  const age = now.getTime() - open.createdAt.getTime()

  if (!open.providerCheckoutId) {
    if (age < CREATION_WINDOW_MS) return { action: 'refuse', message: 'Checkout is already opening. Try again in a minute.' }
    await finishIntent(open, 'failed')
    return { action: 'retry' }
  }

  const checkout = await provider.getCheckout(open.providerCheckoutId)

  if (checkout?.status === 'succeeded') {
    // Paid, but our record missed it. Fetch the subscription first, so the
    // retry sees it and does not sell a second one.
    await provider.syncSubscriptions(open.userId)
    const [current] = await getDatabase().select({ id: subscriptions.id }).from(subscriptions)
      .where(isCurrentSubscription(open.userId)).limit(1)
    if (!current && age < CHECKOUT_LIFETIME_MS) {
      return { action: 'refuse', message: 'Your payment went through and Pro is being set up. Check Account → Billing in a minute.' }
    }
    await finishIntent(open, 'succeeded')
    return { action: 'retry' }
  }

  if (checkout?.status === 'confirmed') {
    return { action: 'refuse', message: 'Your payment is being processed. Check Account → Billing in a minute.' }
  }

  if (checkout?.status === 'open' && checkout.expiresAt > now) {
    if (open.productKey === productKey) return { action: 'reuse', url: checkout.url }
    return { action: 'refuse', message: 'You have a checkout open for another Pro plan. Finish that one, or try again tomorrow.' }
  }

  if (checkout && !['open', 'expired', 'failed'].includes(checkout.status)) {
    return { action: 'refuse', message: 'An earlier checkout is still being processed. Try again later.' }
  }

  await finishIntent(open, 'expired')
  return { action: 'retry' }
}

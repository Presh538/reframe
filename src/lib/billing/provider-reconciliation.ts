import 'server-only'
import { AlreadyCanceledSubscription } from '@polar-sh/sdk/models/errors/alreadycanceledsubscription.js'
import { and, eq, inArray } from 'drizzle-orm'
import { getDatabase } from '@/lib/db/client'
import { billingCustomers, subscriptions } from '@/lib/db/schema'
import { getPolarClient } from './polar'
import { grantSubscriptionPeriodCredits, subscriptionStateFromWebhook, syncSubscription, UntrustedBillingEventError } from './fulfillment'

const LIVE = ['active', 'past_due', 'trialing', 'paused', 'incomplete']

/** Fetch canonical state, not just activeSubscriptions (which omits revocations). */
export async function reconcileUserSubscriptions(userId: string) {
  const polar = getPolarClient()
  const local = await getDatabase().select().from(subscriptions).where(and(eq(subscriptions.userId, userId),
    inArray(subscriptions.status, LIVE))).limit(20)
  const customer = await polar.customers.getStateExternal({ externalId: userId }, { timeoutMs: 10000 })
  const ids = [...new Set([...local.map(row => row.providerSubscriptionId), ...customer.activeSubscriptions.map(row => row.id)])]
  let synced = 0
  // Bound both request count and provider concurrency; no client-supplied IDs.
  for (let offset = 0; offset < ids.length; offset += 3) {
    const snapshots = await Promise.all(ids.slice(offset, offset + 3).map(id => polar.subscriptions.get({ id }, { timeoutMs: 10000 })))
    for (const subscription of snapshots) {
      const state = subscriptionStateFromWebhook(subscription)
      if (state.userId !== userId) throw new UntrustedBillingEventError('Provider customer ownership mismatch')
      await syncSubscription(state)
      await grantSubscriptionPeriodCredits(state)
      synced++
    }
  }
  return synced
}

/** Ends every subscription at once, for an account that is gone. Safe to repeat. */
export async function endSubscriptions(userId: string): Promise<void> {
  const db = getDatabase()
  const [customer] = await db.select({ id: billingCustomers.userId }).from(billingCustomers).where(eq(billingCustomers.userId, userId)).limit(1)
  const local = await db.select({ id: subscriptions.providerSubscriptionId }).from(subscriptions)
    .where(and(eq(subscriptions.userId, userId), inArray(subscriptions.status, LIVE)))
  // Someone who never bought anything is unknown to Polar.
  if (!customer && !local.length) return

  const polar = getPolarClient()
  const known = await polar.customers.getStateExternal({ externalId: userId }, { timeoutMs: 10000 })
  for (const id of new Set([...local.map(row => row.id), ...known.activeSubscriptions.map(row => row.id)])) {
    try {
      await polar.subscriptions.revoke({ id }, { timeoutMs: 10000 })
    } catch (error) {
      if (!(error instanceof AlreadyCanceledSubscription)) throw error
    }
  }
}

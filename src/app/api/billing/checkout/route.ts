import { EDITOR_PATH } from '@/lib/routes'
import { and, eq } from 'drizzle-orm'
import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { AuthenticationRequiredError, requireCurrentAppUser } from '@/lib/auth/current-user'
import { getCatalogProduct, ProductKeySchema } from '@/lib/billing/catalog'
import { prepareCheckoutIntent, resolveOpenCheckout } from '@/lib/billing/checkout-intent'
import { getPolarClient } from '@/lib/billing/polar'
import { reconcileUserSubscriptions } from '@/lib/billing/provider-reconciliation'
import { getDatabase } from '@/lib/db/client'
import { billingProducts, checkoutIntents } from '@/lib/db/schema'
import { returnOriginFor } from '@/lib/app-origin'
import { checkRateLimit, RateLimitUnavailableError } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const RequestSchema = z.object({
  productKey: ProductKeySchema,
  idempotencyKey: z.string().uuid(),
})

function response(body: Record<string, unknown>, status: number) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store, max-age=0' },
  })
}

/** Null when Polar no longer has it. Any other failure is thrown. */
async function getProviderCheckout(id: string) {
  try {
    return await getPolarClient().checkouts.get({ id }, { timeoutMs: 10_000 })
  } catch (error) {
    if (error && typeof error === 'object' && 'statusCode' in error && error.statusCode === 404) return null
    throw error
  }
}

export async function POST(request: NextRequest) {
  try {
    const rateLimit = await checkRateLimit(request, { name: 'billing-checkout', limit: 10, window: '1 h' })
    if (!rateLimit.success) return response({ error: 'Too many checkout attempts' }, 429)
  } catch (error) {
    if (error instanceof RateLimitUnavailableError) return response({ error: 'Checkout temporarily unavailable' }, 503)
    throw error
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return response({ error: 'Invalid JSON body' }, 400)
  }

  const parsed = RequestSchema.safeParse(body)
  if (!parsed.success) return response({ error: 'Invalid checkout request' }, 400)

  let user
  try {
    user = await requireCurrentAppUser()
  } catch (error) {
    if (error instanceof AuthenticationRequiredError) return response({ error: 'Authentication required' }, 401)
    throw error
  }

  const product = getCatalogProduct(parsed.data.productKey)
  const db = getDatabase()

  await db.insert(billingProducts).values({
    productKey: product.productKey,
    providerProductId: product.providerProductId,
    kind: product.kind,
    fulfillmentRecipe: product.fulfillmentRecipe,
  }).onConflictDoUpdate({
    target: billingProducts.productKey,
    set: {
      providerProductId: product.providerProductId,
      kind: product.kind,
      fulfillmentRecipe: product.fulfillmentRecipe,
      active: true,
      updatedAt: new Date(),
    },
  })

  let prepared = await prepareCheckoutIntent(user.id, product.productKey, parsed.data.idempotencyKey)
  if (prepared.open) {
    try {
      const earlier = await resolveOpenCheckout(prepared.open, product.productKey, {
        getCheckout: getProviderCheckout,
        syncSubscriptions: reconcileUserSubscriptions,
      })
      if (earlier.action === 'reuse') return response({ checkoutUrl: earlier.url }, 200)
      if (earlier.action === 'refuse') return response({ error: earlier.message }, 409)
    } catch (error) {
      console.error('[billing-checkout] earlier checkout could not be read', {
        intentId: prepared.open.id,
        error: error instanceof Error ? error.name : 'unknown',
      })
      return response({ error: 'Checkout temporarily unavailable' }, 503)
    }
    prepared = await prepareCheckoutIntent(user.id, product.productKey, parsed.data.idempotencyKey)
    // Another tab got there first.
    if (prepared.open) return response({ error: 'Checkout is already opening. Try again in a minute.' }, 409)
  }
  if (prepared.error) return response({ error: prepared.error }, 409)
  const createdIntent = prepared.createdIntent

  if (!createdIntent) {
    const existing = prepared.existing
    if (existing?.status === 'succeeded') return response({ error: 'This purchase has already completed. Check Account → Billing.' }, 409)

    if (!existing?.providerCheckoutId) {
      return response({ error: 'Checkout creation is already in progress' }, 409)
    }

    try {
      const checkout = await getPolarClient().checkouts.get({ id: existing.providerCheckoutId })
      return response({ checkoutUrl: checkout.url }, 200)
    } catch {
      return response({ error: 'Unable to recover checkout' }, 503)
    }
  }

  // Return to the deployment the purchase started on (e.g. a preview), never to
  // an arbitrary Host header.
  const appUrl = returnOriginFor(request)
  const customerIpAddress = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || undefined

  try {
    const checkout = await getPolarClient().checkouts.create({
      products: [product.providerProductId],
      externalCustomerId: user.id,
      customerIpAddress,
      successUrl: `${appUrl}${EDITOR_PATH}?billing=success&checkout_id={CHECKOUT_ID}`,
      returnUrl: `${appUrl}${EDITOR_PATH}`,
      metadata: {
        checkout_intent_id: createdIntent.id,
        product_key: product.productKey,
      },
      allowDiscountCodes: false,
    }, { timeoutMs: 10_000 })

    await db.update(checkoutIntents).set({
      providerCheckoutId: checkout.id,
      status: 'open',
      updatedAt: new Date(),
    }).where(eq(checkoutIntents.id, createdIntent.id))

    return response({ checkoutUrl: checkout.url }, 201)
  } catch (error) {
    await db.update(checkoutIntents).set({
      status: 'failed',
      updatedAt: new Date(),
    }).where(eq(checkoutIntents.id, createdIntent.id))

    console.error('[billing-checkout] Polar checkout creation failed', {
      intentId: createdIntent.id,
      error: error instanceof Error ? error.name : 'unknown',
    })
    return response({ error: 'Checkout temporarily unavailable' }, 503)
  }
}

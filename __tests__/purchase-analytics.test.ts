jest.mock('server-only', () => ({}), { virtual: true })

const captureImmediate = jest.fn()
jest.mock('@/lib/posthog-server', () => ({ getPostHogClient: () => ({ captureImmediate }) }))

import type { Order } from '@polar-sh/sdk/models/components/order.js'
import { paidOrderEvent, trackPaidOrder } from '@/lib/billing/purchase-analytics'

const order = {
  id: '6f0f6b8e-0000-4000-8000-000000000001', paid: true, refundedAmount: 0, netAmount: 900, currency: 'usd',
  billingReason: 'purchase', createdAt: new Date('2026-12-23T00:00:00Z'),
  metadata: { product_key: 'project_pass_7d', checkout_intent_id: 'private' },
  customerId: 'cus_private', customer: { email: 'buyer@example.com', externalId: 'user_private' },
} as unknown as Order

describe('server purchase event', () => {
  const server = process.env.POLAR_SERVER
  beforeEach(() => captureImmediate.mockReset())
  afterAll(() => { if (server === undefined) delete process.env.POLAR_SERVER; else process.env.POLAR_SERVER = server })

  it('says what was bought and nothing about who bought it', () => {
    const event = paidOrderEvent(order)
    expect(event).toMatchObject({ event: 'order_paid', properties: { productKey: 'project_pass_7d', netAmount: 9, currency: 'USD' } })
    expect(JSON.stringify(event)).not.toMatch(/private|buyer@/)
  })

  it('is identical for repeat deliveries, so PostHog counts the order once', () => {
    expect(paidOrderEvent(order)).toEqual(paidOrderEvent({ ...order }))
    expect(paidOrderEvent(order)?.uuid).toBe(order.id)
  })

  it('ignores unpaid and refunded orders', () => {
    expect(paidOrderEvent({ ...order, paid: false })).toBeNull()
    expect(paidOrderEvent({ ...order, refundedAmount: 900 })).toBeNull()
  })

  it('sends live orders only, and never throws', async () => {
    process.env.POLAR_SERVER = 'sandbox'
    await trackPaidOrder(order)
    expect(captureImmediate).not.toHaveBeenCalled()
    process.env.POLAR_SERVER = 'production'
    captureImmediate.mockRejectedValue(new Error('down'))
    await expect(trackPaidOrder(order)).resolves.toBeUndefined()
    expect(captureImmediate).toHaveBeenCalledTimes(1)
  })
})

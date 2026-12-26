/** What the prompt gets back when Anthropic cannot be used. */
jest.mock('server-only', () => ({}))
const generateText = jest.fn()
const alertAiDown = jest.fn()
const refundAiGeneration = jest.fn()
jest.mock('ai', () => ({
  generateText,
  Output: { object: () => ({}) },
  NoObjectGeneratedError: { isInstance: (error: Error) => error.name === 'NoObject' },
}))
jest.mock('@ai-sdk/anthropic', () => ({ anthropic: () => ({}) }))
jest.mock('@posthog/ai', () => ({ withTracing: () => ({}) }))
jest.mock('next/server', () => ({ ...jest.requireActual('next/server'), after: (task: () => unknown) => { void task() } }))
jest.mock('@/lib/posthog-server', () => ({ getPostHogClient: () => null }))
jest.mock('@/lib/alerts', () => ({ alertAiDown }))
jest.mock('@/lib/rate-limit', () => ({ checkRateLimit: async () => ({ success: true, reset: 0 }), RateLimitUnavailableError: class extends Error {} }))
jest.mock('@/lib/billing/ai-metering', () => ({
  beginAiGeneration: async () => ({ mode: 'unmetered' }), refundAiGeneration, settleAiGeneration: jest.fn(), AiMeterDeniedError: class extends Error {},
}))

import type { NextRequest } from 'next/server'
import { POST } from '@/app/api/ai-animate/route'
import { DEFAULT_ARTWORK, DEFAULT_PARAMS } from '@/types'

const NO_CREDIT = Object.assign(new Error('Your credit balance is too low to access the Anthropic API.'), { statusCode: 400 })
const send = async () => {
  const response = await POST(new Request('http://localhost/api/ai-animate', { method: 'POST', body: JSON.stringify({
    prompt: 'make it spin', context: {
      fileName: 'a.svg', scene: null, palette: [], selected: [], history: [],
      look: { activePresetId: null, customAnimationPlan: null, params: DEFAULT_PARAMS, artwork: DEFAULT_ARTWORK },
    },
  }) }) as NextRequest)
  return { status: response.status, body: await response.json() }
}

const key = process.env.ANTHROPIC_API_KEY
beforeEach(() => {
  jest.clearAllMocks()
  jest.spyOn(console, 'error').mockImplementation(() => {})
  process.env.ANTHROPIC_API_KEY = 'test'
})
afterAll(() => { if (key === undefined) delete process.env.ANTHROPIC_API_KEY; else process.env.ANTHROPIC_API_KEY = key })

it('out of credit: tells the owner, hands the credit back and lets a preset stand in', async () => {
  generateText.mockRejectedValue(NO_CREDIT)
  const { status, body } = await send()
  expect([status, body.unavailable]).toEqual([503, true])
  expect(JSON.stringify(body)).not.toMatch(/credit|anthropic/i)
  expect(alertAiDown).toHaveBeenCalledWith('credits_exhausted')
  expect(refundAiGeneration).toHaveBeenCalledWith({ mode: 'unmetered' }, 'credits_exhausted')
})

it('sees the real cause inside a retried error', async () => {
  generateText.mockRejectedValue(Object.assign(new Error('Failed after 2 attempts.'), { lastError: Object.assign(new Error('Overloaded'), { statusCode: 529 }) }))
  expect((await send()).body.unavailable).toBe(true)
  expect(alertAiDown).toHaveBeenCalledWith('overloaded')
})

it('an answer that made no sense is not an outage', async () => {
  generateText.mockRejectedValue(Object.assign(new Error('x'), { name: 'NoObject', finishReason: 'length' }))
  const { status, body } = await send()
  expect([status, body.unavailable]).toEqual([422, undefined])
})

it('no key: says it is unavailable and tells the owner', async () => {
  delete process.env.ANTHROPIC_API_KEY
  expect((await send()).body.unavailable).toBe(true)
  expect(alertAiDown).toHaveBeenCalledWith('key_missing')
})

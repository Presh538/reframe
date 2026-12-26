jest.mock('server-only', () => ({}))
const set = jest.fn()
const del = jest.fn()
jest.mock('@/lib/redis', () => ({ getRedis: () => ({ set, del }) }))

import { alertAiDown, forgetAlerts } from '@/lib/alerts'

const post = jest.fn()
const realFetch = global.fetch
const body = () => JSON.parse(post.mock.calls[0][1].body)

beforeEach(() => {
  jest.resetAllMocks()
  forgetAlerts()
  set.mockResolvedValue('OK')
  post.mockResolvedValue({ ok: true })
  global.fetch = post
  process.env.ALERT_WEBHOOK_URL = 'https://hooks.slack.com/services/x'
})
afterAll(() => { global.fetch = realFetch; delete process.env.ALERT_WEBHOOK_URL })

it('says what to do, once', async () => {
  await alertAiDown('credits_exhausted')
  await alertAiDown('credits_exhausted')
  expect(post).toHaveBeenCalledTimes(1)
  expect(body().text).toContain('out of credit')
})

it('stays quiet when another server has already said so', async () => {
  set.mockResolvedValue(null)
  await alertAiDown('credits_exhausted')
  expect(post).not.toHaveBeenCalled()
})

it('writes to Discord in its own format', async () => {
  process.env.ALERT_WEBHOOK_URL = 'https://discord.com/api/webhooks/x'
  await alertAiDown('auth_invalid')
  expect(body().content).toContain('API key')
})

it('tries again after a message that did not arrive', async () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => {})
  post.mockResolvedValueOnce({ ok: false, status: 500 })
  await alertAiDown('credits_exhausted')
  expect(del).toHaveBeenCalledTimes(1)
  await alertAiDown('credits_exhausted')
  expect(post).toHaveBeenCalledTimes(2)
  log.mockRestore()
})

it('sends even when Redis is down', async () => {
  set.mockRejectedValue(new Error('down'))
  await alertAiDown('credits_exhausted')
  expect(post).toHaveBeenCalledTimes(1)
})

it('ignores passing trouble, and does nothing without an address', async () => {
  await alertAiDown('overloaded')
  delete process.env.ALERT_WEBHOOK_URL
  await alertAiDown('credits_exhausted')
  expect(post).not.toHaveBeenCalled()
})

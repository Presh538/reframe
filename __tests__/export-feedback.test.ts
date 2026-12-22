jest.mock('server-only', () => ({}))
import { exportFeedback, type ExportPermit } from '@/lib/billing/export-credit-client'

const permit = (overrides: Partial<ExportPermit>): ExportPermit =>
  ({ allowed: true, watermark: false, via: null, operationId: null, freeRemaining: null, reason: null, ...overrides })

it('says how many free exports are left', () => {
  expect(exportFeedback(permit({ via: 'free', operationId: 'op-1', freeRemaining: 2 }))?.message).toMatch(/2 of 3 free left/)
  expect(exportFeedback(permit({ via: 'free', operationId: 'op-1', freeRemaining: 0 }))?.message).toMatch(/last free one/)
})
it('explains the watermark rather than leaving it unexplained', () => {
  const note = exportFeedback(permit({ watermark: true, reason: 'limit' }))
  expect(note?.type).toBe('info')
  expect(note?.message).toMatch(/watermark/i)
})
it('tells a signed-out visitor how to lose the watermark', () => {
  expect(exportFeedback(permit({ watermark: true, reason: 'sign_in' }))?.message).toMatch(/sign in/i)
})
it('says nothing to Pro, who paid not to think about it', () => {
  expect(exportFeedback(permit({ via: 'pro' }))).toBeNull()
})

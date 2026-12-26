import 'server-only'

import { getRedis } from '@/lib/redis'

/** Failures that last until someone with the keys does something about them. */
const PROBLEMS: Record<string, string> = {
  credits_exhausted: 'The Anthropic account is out of credit. Add credit at https://platform.claude.com under Billing.',
  auth_invalid: 'Anthropic refused the API key. Check ANTHROPIC_API_KEY in Vercel.',
  model_or_base_url_misconfigured: 'Anthropic does not recognise the model or the address it was sent to.',
  key_missing: 'ANTHROPIC_API_KEY is not set.',
}
const QUIET_SECONDS = 6 * 60 * 60
let lastSent: Record<string, number> = {}

/** For tests. */
export function forgetAlerts() { lastSent = {} }

/**
 * Tells the owner that AI prompts are failing, at most once every six hours for
 * each problem. Posts to a Slack or Discord webhook. Carries nothing about the
 * person or their request. Never throws.
 */
export async function alertAiDown(reason: string): Promise<void> {
  const problem = PROBLEMS[reason]
  const url = process.env.ALERT_WEBHOOK_URL
  if (!problem || !url) return

  const where = process.env.VERCEL_ENV ?? 'local'
  const key = `alert:ai:${where}:${reason}`
  if (Date.now() - (lastSent[key] ?? -Infinity) < QUIET_SECONDS * 1000) return
  lastSent[key] = Date.now()

  let redis: ReturnType<typeof getRedis> = null
  try {
    redis = getRedis()
    // Other servers keep their own memory, so they agree here on who sends it.
    if (redis && !(await redis.set(key, 1, { nx: true, ex: QUIET_SECONDS }))) return
  } catch { /* Two alerts are better than none. */ }

  try {
    const message = `Reframe (${where}): AI prompts are failing. ${problem} People are getting the closest preset, or an error, until then.`
    const discord = /(^|\.)discord(app)?\.com$/.test(new URL(url).hostname)
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(discord ? { content: message } : { text: message }),
      signal: AbortSignal.timeout(5_000),
    })
    if (!response.ok) throw new Error(`status ${response.status}`)
  } catch (error) {
    // Without the address, which is a secret. The next failure tries again.
    console.error('[alerts] could not send', error instanceof Error ? error.name : 'unknown')
    delete lastSent[key]
    try { await redis?.del(key) } catch { /* it expires by itself */ }
  }
}

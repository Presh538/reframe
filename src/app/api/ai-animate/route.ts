/**
 * POST /api/ai-animate
 *
 * Turns a request in plain words into a new look for the artwork: a preset or a
 * plan for its separate parts, settings, background and colours. The model
 * drafts it; lib/custom-animation/ai-reply.ts decides what is allowed through.
 */

import { randomUUID }              from 'crypto'
import { after, type NextRequest } from 'next/server'
import { NextResponse }            from 'next/server'
import { generateText, NoObjectGeneratedError, Output } from 'ai'
import { anthropic, type AnthropicLanguageModelOptions } from '@ai-sdk/anthropic'
import { alertAiDown }             from '@/lib/alerts'
import { withTracing }             from '@posthog/ai'
import { getPostHogClient }        from '@/lib/posthog-server'
import { checkRateLimit, RateLimitUnavailableError } from '@/lib/rate-limit'
import {
  AiMeterDeniedError,
  beginAiGeneration,
  refundAiGeneration,
  settleAiGeneration,
  type AiMeter,
} from '@/lib/billing/ai-metering'
import { AI_ANIMATE_MODEL, estimateCostMicros } from '@/lib/billing/ai-pricing'
import { AiReplySchema, buildLook, sameLook, type AnimateResponse } from '@/lib/custom-animation/ai-reply'
import { describeRequest, RequestSchema, SYSTEM } from '@/lib/custom-animation/ai-prompt'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 60

// ── Error classification ──────────────────────────────────────

type AiFailure = { reason: string; userMessage: string; status: number }

/** `unavailable` tells the editor to offer the closest preset instead. */
const down = (error: string, status = 503) => NextResponse.json({ error, unavailable: true }, { status })

/**
 * Maps an upstream AI error to (a) a precise `reason` for logs + analytics and
 * (b) a safe user-facing message.
 *
 * End users never see billing or configuration details — but the `reason` makes
 * the true cause obvious in server logs and in the PostHog `ai_animate_failed`
 * event, so "out of credits" is never again indistinguishable from "bad config".
 */
function classifyAiError(err: unknown): AiFailure {
  type Upstream = { statusCode?: number; message?: string; responseBody?: string }
  // After a retry, the real error is wrapped in another.
  const e = ((err as { lastError?: unknown } | undefined)?.lastError ?? err) as Upstream | undefined
  const status = typeof e?.statusCode === 'number' ? e.statusCode : 0
  const text = `${e?.message ?? ''} ${e?.responseBody ?? ''}`.toLowerCase()

  const BUSY = 'The AI is busy right now — please try again in a moment.'
  const DOWN = 'AI features are temporarily unavailable. Please try again later.'

  // It answered, but not with anything usable: cut short, declined or garbled.
  if (NoObjectGeneratedError.isInstance(err)) {
    return { reason: `no_answer_${err.finishReason ?? 'unknown'}`, userMessage: 'The AI couldn’t turn that into motion. Try describing it another way. No credit was used.', status: 422 }
  }

  // Billing first: Anthropic reports an exhausted balance as a 400, so the
  // message is the only reliable signal.
  if (text.includes('credit') || text.includes('billing') || text.includes('quota')) {
    return { reason: 'credits_exhausted', userMessage: DOWN, status: 503 }
  }
  if (status === 429) return { reason: 'rate_limited', userMessage: BUSY, status: 429 }
  if (status === 529 || status === 503) return { reason: 'overloaded', userMessage: BUSY, status: 503 }
  if (status === 401 || status === 403) return { reason: 'auth_invalid', userMessage: DOWN, status: 503 }
  // 404 = unknown model, or a base URL missing its /v1 segment.
  if (status === 404) return { reason: 'model_or_base_url_misconfigured', userMessage: DOWN, status: 503 }
  if (text.includes('timeout') || text.includes('aborted')) {
    return { reason: 'timeout', userMessage: BUSY, status: 503 }
  }
  return { reason: 'unknown', userMessage: DOWN, status: 500 }
}

const NOTHING_CHANGED = 'That changed nothing here. I can move or recolour parts of the drawing, but I can’t remove them.'

// ── Handler ───────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error('[ai-animate] ANTHROPIC_API_KEY is not configured')
    after(() => alertAiDown('key_missing'))
    return down('AI features are temporarily unavailable. Please try again later.')
  }

  let rateLimit
  try {
    rateLimit = await checkRateLimit(request, { name: 'ai-animate', limit: 20, window: '10 m' })
  } catch (error) {
    if (error instanceof RateLimitUnavailableError) {
      return down('AI features are temporarily unavailable.')
    }
    throw error
  }
  if (!rateLimit.success) {
    return NextResponse.json(
      { error: 'Too many AI requests — please wait a few minutes.' },
      { status: 429, headers: { 'Retry-After': String(Math.max(1, Math.ceil((rateLimit.reset - Date.now()) / 1000))) } },
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const parsed = RequestSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid request body', details: parsed.error.flatten() },
      { status: 400 }
    )
  }

  const { prompt, context, conversationId } = parsed.data

  // Reserve billing capacity BEFORE spending anything upstream. A denial here
  // must never fall through to an unmetered generation.
  let meter: AiMeter
  try {
    meter = await beginAiGeneration(request, parsed.data.idempotencyKey ?? randomUUID())
  } catch (error) {
    if (error instanceof AiMeterDeniedError) {
      const { status, error: message, reason } = error.denial
      after(() => {
        try {
          getPostHogClient()?.capture({
            distinctId: 'server_ai',
            event:      'ai_animate_denied',
            properties: { reason, statusCode: status },
          })
        } catch { /* non-critical */ }
      })
      if (reason === 'metering_unavailable') return down(message, status)
      return NextResponse.json({ error: message, reason }, { status })
    }
    console.error('[ai-animate] metering failed', error)
    return down('AI features are temporarily unavailable. Please try again later.')
  }

  try {
    const posthog = getPostHogClient()
    const model = posthog
      ? withTracing(anthropic(AI_ANIMATE_MODEL), posthog, {
          posthogDistinctId: meter.mode === 'user' ? meter.userId : undefined,
          posthogTraceId: randomUUID(),
          posthogProperties: {
            $ai_session_id: conversationId ?? parsed.data.idempotencyKey ?? randomUUID(),
          },
          // Tokens and timing only. The privacy page says prompts are not kept.
          posthogPrivacyMode: true,
          posthogCaptureImmediate: true,
        })
      : anthropic(AI_ANIMATE_MODEL)

    const { output: reply, usage, response } = await generateText({
      model,
      output: Output.object({ schema: AiReplySchema }),
      system: SYSTEM,
      prompt: describeRequest(parsed.data),
      // Thinking counts towards this too.
      maxOutputTokens: 16_000,
      abortSignal: AbortSignal.timeout(50_000),
      maxRetries: 1,
      providerOptions: {
        anthropic: {
          // The installed SDK does not know this model yet, so say what it can do.
          structuredOutputMode: 'outputFormat',
          thinking: { type: 'adaptive' },
          effort: 'low',
        } satisfies AnthropicLanguageModelOptions,
      },
    })

    const look = buildLook(reply, context.look, context.scene, context.palette, context.selected)
    if (!look) {
      // The user got nothing usable, so the credit goes back.
      await refundAiGeneration(meter, 'unusable_scene')
      return NextResponse.json(
        { error: 'The AI couldn’t match that to the parts of this artwork. Try naming the part, or click it first. No credit was used.' },
        { status: 422 },
      )
    }

    const changed = !sameLook(look, context.look)
    // It meant to change something and nothing moved, so its words describe a
    // change that did not happen.
    const claimed = !changed && (reply.motion !== 'keep' || reply.params !== null || reply.artwork !== null)
    const output: AnimateResponse = {
      changed,
      look,
      title: reply.title.trim().slice(0, 60) || 'New version',
      reply: claimed ? NOTHING_CHANGED : reply.reply.trim().slice(0, 300),
      next: reply.next.map(text => text.trim()).filter(Boolean).slice(0, 2).map(text => text.slice(0, 80)),
    }
    if (!changed) {
      await refundAiGeneration(meter, 'no_change')
      return NextResponse.json(output)
    }

    await settleAiGeneration(meter, {
      inputTokens:  usage?.inputTokens,
      outputTokens: usage?.outputTokens,
      // Recorded per generation so margin can be measured rather than assumed:
      // the allowance is what a subscription costs to serve.
      estimatedCostMicros: estimateCostMicros(AI_ANIMATE_MODEL, usage?.inputTokens, usage?.outputTokens),
      providerRequestId: response?.id,
    })

    after(() => {
      try {
        getPostHogClient()?.capture({
          distinctId: 'server_ai',
          event:      'ai_animate_succeeded',
          properties: {
            kind: look.customAnimationPlan ? 'custom' : 'preset',
            presetId: look.activePresetId,
            trackCount: look.customAnimationPlan?.tracks.length ?? 0,
            selectedCount: context.selected.length,
            turn: context.history.length + 1,
            artworkChanged: look.artwork !== context.look.artwork,
            promptLength: prompt.length,
          },
        })
      } catch { /* non-critical */ }
    })

    return NextResponse.json(output)
  } catch (err) {
    const { reason, userMessage, status } = classifyAiError(err)
    // Precise reason up front so the cause is obvious at a glance in logs.
    console.error(`[ai-animate] FAILED reason=${reason}`, err)

    // The generation failed, so the reservation must not become a charge.
    await refundAiGeneration(meter, reason)

    after(() => alertAiDown(reason))
    after(() => {
      try {
        getPostHogClient()?.capture({
          distinctId: 'server_ai',
          event:      'ai_animate_failed',
          properties: { reason, statusCode: status, promptLength: prompt.length },
        })
      } catch { /* non-critical */ }
    })

    // It answered, so a preset is not what they need. They can put it another way.
    if (status === 422) return NextResponse.json({ error: userMessage }, { status })
    return down(userMessage, status)
  }
}

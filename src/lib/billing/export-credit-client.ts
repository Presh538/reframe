'use client'

import { canWatermark } from '@/lib/billing/export-rules'
import { FREE_CLEAN_EXPORTS_PER_MONTH, PROJECT_PASS_DAYS } from '@/lib/billing/offer'
import { refreshEntitlements } from '@/lib/billing/useEntitlements'

/**
 * Client half of export metering.
 *
 * The server decides whether an export may go ahead and whether it carries the
 * watermark; this only relays the outcome and reports how the export ended, so
 * a free export is either counted or handed back.
 *
 * Every failure here falls back to the least generous answer. Encoding runs in
 * the browser, so this is not a lock, but it must not be the thing that gives
 * a clean export away when the server never agreed.
 */
export type ExportPermit = {
  allowed: boolean
  watermark: boolean
  via: 'unmetered' | 'pro' | 'pass' | 'free' | null
  operationId: string | null
  freeRemaining: number | null
  reason: 'sign_in' | 'limit' | 'unavailable' | null
}

function unavailable(format: string): ExportPermit {
  const allowed = canWatermark(format)
  return { allowed, watermark: allowed, via: null, operationId: null, freeRemaining: null, reason: 'unavailable' }
}

export async function beginMeteredExport(format: string, artworkId: string | null): Promise<ExportPermit> {
  try {
    const response = await fetch('/api/export/credit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // One key per export, so a retried request cannot count twice.
      body: JSON.stringify({ phase: 'begin', idempotencyKey: crypto.randomUUID(), format, artworkId }),
    })
    if (!response.ok) return unavailable(format)
    const body = await response.json() as Partial<ExportPermit>
    if (typeof body.allowed !== 'boolean' || typeof body.watermark !== 'boolean') return unavailable(format)
    return {
      allowed: body.allowed,
      watermark: body.watermark,
      via: body.via ?? null,
      operationId: body.operationId ?? null,
      freeRemaining: body.freeRemaining ?? null,
      reason: body.reason ?? null,
    }
  } catch {
    return unavailable(format)
  }
}

/**
 * Closes out a metered export. `succeeded` confirms it; anything else gives
 * the free export back. Silent by design: the customer already has their file
 * (or already has an error), and a bookkeeping failure is ours to notice, not
 * theirs. The daily sweep covers a report that never arrives.
 */
export async function finishMeteredExport(
  permit: ExportPermit,
  outcome: 'succeeded' | 'failed',
): Promise<void> {
  if (permit.operationId) {
    try {
      await fetch('/api/export/credit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          outcome === 'succeeded'
            ? { phase: 'settle', operationId: permit.operationId }
            : { phase: 'refund', operationId: permit.operationId, reason: 'export_failed' },
        ),
        // The tab may be closing behind a download; let the request outlive it.
        keepalive: true,
      })
    } catch { /* swept by the stale-reservation sweep */ }
  }
  // The allowance or a pass may have moved, so nothing should show the old one.
  if (permit.operationId || permit.via === 'pass') refreshEntitlements()
}

/**
 * What to tell someone about an export that just finished.
 *
 * Returns null when there is nothing worth saying: Pro paid not to think about
 * this.
 */
export function exportFeedback(permit: ExportPermit): { message: string; type: 'success' | 'info' } | null {
  if (permit.via === 'free') {
    const left = permit.freeRemaining ?? 0
    return {
      message: left > 0
        ? `Clean export. ${left} of ${FREE_CLEAN_EXPORTS_PER_MONTH} free left this month`
        : 'Clean export. That was your last free one this month',
      type: 'success',
    }
  }
  if (permit.via === 'pass') {
    return { message: `Clean export. Your Project Pass covers this artwork for its ${PROJECT_PASS_DAYS} days`, type: 'success' }
  }
  if (permit.watermark) {
    return {
      message: permit.reason === 'sign_in'
        ? `Exported with a Reframe watermark. Sign in for ${FREE_CLEAN_EXPORTS_PER_MONTH} clean exports a month`
        : 'Exported with a Reframe watermark',
      type: 'info',
    }
  }
  return null
}

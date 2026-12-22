import 'server-only'

import { and, asc, count, eq, gt, gte, inArray, notExists, or, sql } from 'drizzle-orm'
import { completeAiCredit, releaseAiCredit } from '@/lib/billing/credits'
import { hasFeature } from '@/lib/billing/entitlements'
import { canWatermark, sameArtwork, type ProjectPass } from '@/lib/billing/export-rules'
import { FREE_CLEAN_EXPORTS_PER_MONTH } from '@/lib/billing/offer'
import { STALE_RESERVATION_MS } from '@/lib/billing/policy'
import { getDatabase } from '@/lib/db/client'
import { creditAccounts, exportPasses, usageCreditAllocations, usageOperations } from '@/lib/db/schema'

/**
 * Confirms the operation is this account's, and is an export.
 *
 * completeAiCredit and releaseAiCredit both act on an operation id alone, so
 * without this an authenticated caller could settle or release an operation
 * belonging to someone else, or interfere with an AI generation still in
 * flight. Ids are random UUIDs and the damage would be limited, but the
 * endpoint takes the id from the client, so it is checked rather than trusted.
 */
async function ownsExportOperation(userId: string, operationId: string): Promise<boolean> {
  const [operation] = await getDatabase()
    .select({ id: usageOperations.id })
    .from(usageOperations)
    .where(and(
      eq(usageOperations.id, operationId),
      eq(usageOperations.userId, userId),
      eq(usageOperations.operationType, 'export_watermark_free'),
    ))
    .limit(1)
  return operation !== undefined
}

/**
 * The server's answer to "may this export go ahead, and is it clean?".
 *
 * In order:
 *
 *   Pro             -> clean, nothing counted.
 *   Project Pass    -> clean for the one artwork it is tied to. The first
 *                      export of a new artwork ties an unused pass to it.
 *   Free allowance  -> clean, and counted against this month's.
 *   Otherwise       -> GIF and WebM still export, with the watermark. Lottie
 *                      and SVG cannot carry one, so they are refused and the
 *                      reason says what would unlock them.
 *
 * A free export is reserved here and confirmed with `settleExport`, so one
 * that fails to produce a file hands its place back with `refundExport`.
 */
export type ExportMeter = {
  allowed: boolean
  watermark: boolean
  via: 'unmetered' | 'pro' | 'pass' | 'free' | null
  operationId: string | null
  /** Free exports left this month once this one counts. Only set for 'free'. */
  freeRemaining: number | null
  reason: 'sign_in' | 'limit' | 'unavailable' | null
}

const clean = (via: 'unmetered' | 'pro' | 'pass'): ExportMeter =>
  ({ allowed: true, watermark: false, via, operationId: null, freeRemaining: null, reason: null })

/** With no database there are no accounts to meter, matching how AI behaves. */
export const UNMETERED_EXPORT: ExportMeter = clean('unmetered')

function withoutAllowance(format: string, reason: 'sign_in' | 'limit' | 'unavailable'): ExportMeter {
  const allowed = canWatermark(format)
  return { allowed, watermark: allowed, via: null, operationId: null, freeRemaining: null, reason }
}

function monthStart(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
}

type Reader = Pick<ReturnType<typeof getDatabase>, 'select'>

/**
 * Clean exports this account has used from this month's free allowance.
 *
 * Counts finished exports plus ones still encoding. A reservation older than
 * the stale limit belongs to a closed tab and must not hold a place. Exports
 * paid for with a credit, before the allowance existed, have an allocation row
 * and are left out: they were already paid for.
 */
async function countFreeExports(db: Reader, userId: string, now: Date): Promise<number> {
  const [row] = await db.select({ used: count() }).from(usageOperations).where(and(
    eq(usageOperations.userId, userId),
    eq(usageOperations.operationType, 'export_watermark_free'),
    gte(usageOperations.reservedAt, monthStart(now)),
    or(
      eq(usageOperations.status, 'succeeded'),
      and(
        inArray(usageOperations.status, ['reserved', 'running']),
        gt(usageOperations.reservedAt, new Date(now.getTime() - STALE_RESERVATION_MS)),
      ),
    ),
    notExists(db.select({ one: sql`1` }).from(usageCreditAllocations)
      .where(eq(usageCreditAllocations.usageOperationId, usageOperations.id))),
  ))
  return Number(row?.used ?? 0)
}

function livePasses(db: Reader, userId: string, now: Date) {
  return db.select().from(exportPasses).where(and(
    eq(exportPasses.userId, userId),
    eq(exportPasses.passType, 'project_7d'),
    inArray(exportPasses.status, ['available', 'bound']),
    gt(exportPasses.availableUntil, now),
  )).orderBy(asc(exportPasses.availableUntil))
}

/** What the export dialog needs to tell someone before they export. */
export async function getExportAllowance(userId: string): Promise<{
  freeRemaining: number
  passes: ProjectPass[]
}> {
  const db = getDatabase()
  const now = new Date()
  const [used, passes] = await Promise.all([countFreeExports(db, userId, now), livePasses(db, userId, now)])
  return {
    freeRemaining: Math.max(0, FREE_CLEAN_EXPORTS_PER_MONTH - used),
    passes: passes.map(pass => ({
      availableUntil: pass.availableUntil!.toISOString(),
      artworkId: pass.sourceFingerprint,
    })),
  }
}

export async function beginExport(
  userId: string | null,
  input: { idempotencyKey: string; format: string; artworkId: string | null },
): Promise<ExportMeter> {
  if (!userId) return withoutAllowance(input.format, 'sign_in')

  try {
    if (await hasFeature(userId, 'export.watermark_free')) return clean('pro')

    return await getDatabase().transaction(async (tx): Promise<ExportMeter> => {
      // The account row is the lock every other metering path takes first, so
      // two tabs cannot both take the last free export or bind the same pass.
      await tx.select().from(creditAccounts).where(eq(creditAccounts.userId, userId)).for('update').limit(1)
      const now = new Date()

      if (input.artworkId) {
        const { artworkId } = input
        const passes = await livePasses(tx, userId, now)
        if (passes.some(pass => pass.sourceFingerprint && sameArtwork(pass.sourceFingerprint, artworkId))) {
          return clean('pass')
        }
        const open = passes.find(pass => pass.status === 'available')
        if (open) {
          await tx.update(exportPasses)
            .set({ status: 'bound', sourceFingerprint: artworkId, boundAt: now, updatedAt: now })
            .where(eq(exportPasses.id, open.id))
          return clean('pass')
        }
      }

      const [existing] = await tx.select({ id: usageOperations.id, status: usageOperations.status })
        .from(usageOperations)
        .where(and(eq(usageOperations.userId, userId), eq(usageOperations.idempotencyKey, input.idempotencyKey)))
        .limit(1)
      const used = await countFreeExports(tx, userId, now)

      // A retried request must not take a second place.
      if (existing) {
        if (existing.status !== 'reserved' && existing.status !== 'succeeded') {
          return withoutAllowance(input.format, 'unavailable')
        }
        return { allowed: true, watermark: false, via: 'free', operationId: existing.id,
          freeRemaining: Math.max(0, FREE_CLEAN_EXPORTS_PER_MONTH - used), reason: null }
      }

      if (used >= FREE_CLEAN_EXPORTS_PER_MONTH) return withoutAllowance(input.format, 'limit')

      // No credit allocation: that absence is what marks it as a free export.
      const [operation] = await tx.insert(usageOperations).values({
        userId,
        operationType: 'export_watermark_free',
        status: 'reserved',
        units: 1,
        idempotencyKey: input.idempotencyKey,
      }).returning({ id: usageOperations.id })

      return { allowed: true, watermark: false, via: 'free', operationId: operation.id,
        freeRemaining: FREE_CLEAN_EXPORTS_PER_MONTH - used - 1, reason: null }
    })
  } catch (error) {
    // A database failure must not hand out a clean export for free.
    console.error('[export-metering] begin failed', {
      error: error instanceof Error ? error.name : 'unknown',
    })
    return withoutAllowance(input.format, 'unavailable')
  }
}

/** Confirms the export after the file has been produced. Never throws. */
export async function settleExport(userId: string, operationId: string): Promise<void> {
  try {
    if (!await ownsExportOperation(userId, operationId)) return
    await completeAiCredit({ operationId })
  } catch (error) {
    // Already reserved, so the customer is not over-counted; the stale
    // reservation is swept by the same path that covers AI generations.
    console.error('[export-metering] settle failed', {
      operationId,
      error: error instanceof Error ? error.name : 'unknown',
    })
  }
}

/** Gives the free export back after a failed one. Never throws. */
export async function refundExport(userId: string, operationId: string, errorCode: string): Promise<void> {
  try {
    if (!await ownsExportOperation(userId, operationId)) return
    await releaseAiCredit(operationId, errorCode)
  } catch (error) {
    console.error('[export-metering] release failed', {
      operationId,
      error: error instanceof Error ? error.name : 'unknown',
    })
  }
}

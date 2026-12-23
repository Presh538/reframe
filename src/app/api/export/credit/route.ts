import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentAppUser } from '@/lib/auth/current-user'
import { beginExport, refundExport, settleExport, UNMETERED_EXPORT } from '@/lib/billing/export-metering'
import { ARTWORK_ID_PATTERN, EXPORT_FORMATS } from '@/lib/billing/export-rules'
import { integrationStatus } from '@/lib/env'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'private, no-store, max-age=0' }

/**
 * Decides whether an export may go ahead and whether it is watermarked, and
 * counts it against the free allowance when that is what paid for it. Encoding
 * runs in the browser, so this cannot force the client's hand -- but the
 * decision is made here, from the account's real plan, passes and usage, rather
 * than from anything the client asserts.
 *
 * Reserve, then settle or refund, so an export that fails gives its place back.
 */
const BodySchema = z.discriminatedUnion('phase', [
  z.object({
    phase: z.literal('begin'),
    idempotencyKey: z.string().uuid(),
    format: z.enum(EXPORT_FORMATS),
    artworkId: z.string().regex(ARTWORK_ID_PATTERN).nullable(),
  }),
  z.object({ phase: z.literal('settle'), operationId: z.string().uuid() }),
  z.object({ phase: z.literal('refund'), operationId: z.string().uuid(), reason: z.string().max(64).optional() }),
])

export async function POST(request: Request) {
  const parsed = BodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400, headers: NO_STORE })
  }

  const body = parsed.data

  if (body.phase === 'begin' && !integrationStatus.database()) {
    return NextResponse.json(UNMETERED_EXPORT, { headers: NO_STORE })
  }

  const user = await getCurrentAppUser()

  if (body.phase === 'begin') {
    const meter = await beginExport(user?.id ?? null, body)
    return NextResponse.json(meter, { headers: NO_STORE })
  }

  // Settling or refunding someone else's operation must not be possible;
  // the helpers check the operation belongs to this account and is an export.
  if (!user) {
    return NextResponse.json({ error: 'Not signed in.' }, { status: 401, headers: NO_STORE })
  }

  if (body.phase === 'settle') await settleExport(user.id, body.operationId)
  else await refundExport(user.id, body.operationId, body.reason ?? 'export_failed')

  return NextResponse.json({ ok: true }, { headers: NO_STORE })
}

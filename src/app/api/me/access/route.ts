import { NextResponse } from 'next/server'
import { getCurrentAppUser } from '@/lib/auth/current-user'
import { getAccountAccess } from '@/lib/billing/entitlements'
import { getCreditBalance } from '@/lib/billing/balance'
import { isProductConfigured, type ProductKey } from '@/lib/billing/catalog'
import { getExportAllowance } from '@/lib/billing/export-metering'
import { integrationStatus } from '@/lib/env'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const OFFERED: ProductKey[] = ['project_pass_7d', 'pro_monthly', 'ai_credits_25']

export async function GET() {
  const noStore = { 'Cache-Control': 'private, no-store, max-age=0' }
  const metered = integrationStatus.database()
  const offers = OFFERED.filter(isProductConfigured)
  const user = await getCurrentAppUser()

  if (!user) {
    return NextResponse.json({
      authenticated: false,
      plan: 'guest',
      features: {},
      credits: null,
      exports: null,
      metered,
      offers,
    }, { headers: noStore })
  }

  const [access, credits, exports] = await Promise.all([
    getAccountAccess(user.id), getCreditBalance(user.id), getExportAllowance(user.id),
  ])

  return NextResponse.json({
    authenticated: true,
    plan: access?.planKey ?? 'free',
    features: access?.features ?? {},
    credits: {
      available: credits?.available ?? 0,
      reserved: credits?.reserved ?? 0,
    },
    exports,
    metered,
    offers,
  }, { headers: noStore })
}

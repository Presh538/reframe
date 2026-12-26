'use client'

import { AnimatePresence } from 'motion/react'
import dynamic from 'next/dynamic'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'

// Most visitors never open it, so it is not part of the page.
const UpgradeModal = dynamic(() => import('@/components/editor/UpgradeModal').then(m => m.UpgradeModal), { ssr: false })
/** The offer signs people in with Clerk, so there is nothing to open without it. */
const CAN_BUY = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY)

export function BuyButton({ source, primary, children }: { source: 'pricing_pass' | 'pricing_pro'; primary?: boolean; children: string }) {
  const [open, setOpen] = useState(false)
  if (!CAN_BUY) return null
  return (
    <>
      <Button variant={primary ? 'primary' : 'secondary'} size="lg" block onClick={() => setOpen(true)}>{children}</Button>
      <AnimatePresence>{open && <UpgradeModal key="upgrade" source={source} onClose={() => setOpen(false)} />}</AnimatePresence>
    </>
  )
}

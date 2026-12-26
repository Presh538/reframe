'use client'

import { Button, buttonClass } from '@/components/ui/Button'
import Link from 'next/link'
import { useState } from 'react'

/**
 * The way forward from the mobile gate. Most phone visitors arrive from a
 * search result or a shared link; telling them "desktop only" with nothing
 * to do next lost them. They can send the editor to themselves for later,
 * or read what it does now.
 */
export function MobileGateActions() {
  const [state, setState] = useState<'idle' | 'copied'>('idle')

  const sendToSelf = async () => {
    const url = window.location.origin
    try {
      // The share sheet lets them mail or message it to themselves.
      if (navigator.share) {
        await navigator.share({ title: 'Reframe — free AI SVG animator', url })
        return
      }
      await navigator.clipboard.writeText(url)
      setState('copied')
      setTimeout(() => setState('idle'), 2500)
    } catch {
      // Share sheet dismissed, or clipboard blocked: nothing to recover.
    }
  }

  return (
    <div style={{ marginTop: 34, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <Button variant="primary" onClick={sendToSelf}>
        {state === 'copied' ? 'Link copied. Open it on your computer' : 'Send the link to my desktop'}
      </Button>
      <Link href="/free-svg-animator" className={buttonClass()}>
        See what it can do
      </Link>
    </div>
  )
}

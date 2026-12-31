import type { Metadata } from 'next'
import Link from 'next/link'
import { LegalPage } from '@/components/legal/LegalPage'
import { LEGAL } from '@/components/legal/legal-config'
import { FREE_CLEAN_EXPORTS_PER_MONTH, PRICE, PROJECT_PASS_DAYS } from '@/lib/billing/offer'

export const metadata: Metadata = {
  title: 'About Reframe',
  description: 'What Reframe is, who it is for, who runs it, and how to get in touch about your account, a payment or a problem.',
  alternates: { canonical: `${LEGAL.site}/about` },
}

export default function AboutPage() {
  return (
    <LegalPage title="About Reframe" summary="Reframe animates SVGs from a sentence. It is for designers and developers who need motion without After Effects.">
      <h2>What it does</h2>
      <p>
        You add a logo, icon or illustration and say how it should move, or pick a ready-made style. You can then
        adjust the speed, easing and colours, and export the result as a GIF, WebM, Lottie, CSS or animated SVG. It
        runs in your browser, with nothing to install.
      </p>

      <h2>What it costs</h2>
      <p>
        Animating is free and needs no account. A free account includes {FREE_CLEAN_EXPORTS_PER_MONTH} exports a month
        without a watermark. If you need more, a Project Pass is {PRICE.projectPass} for one artwork for {PROJECT_PASS_DAYS} days,
        and Pro is {PRICE.pro} a month. You keep all rights to what you upload and what you make.
      </p>

      <h2>Who runs it</h2>
      <p>
        Reframe is operated by {LEGAL.operator}. Payments are handled by Polar. What we store, and for how long, is in
        the <Link href="/privacy">Privacy Policy</Link>.
      </p>

      <h2>Get in touch</h2>
      <p>
        Write to <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a> about your account, a payment, a file
        that won’t open, or something you’d like Reframe to do.
      </p>
    </LegalPage>
  )
}

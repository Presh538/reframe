/**
 * Social preview card for a landing page.
 *
 * Every landing page used to share the generic og-image.jpg, so a link to
 * "SVG to Lottie" looked identical to a link to the homepage in a feed or a
 * chat. Each page now gets a card with its own headline and the drawing it
 * opens with, rendered once at build time.
 */

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'
import { getSample } from '@/lib/start/samples'
import type { LandingConfig } from './Landing'

const INK = '#17171A'
const MUTED = '#66666B'
const CARD = { width: 464, height: 582 }
/** How large the drawing's own frame is on the card. */
const DRAWING = 400

// Embedded as a data URI: reading the
// file at build time keeps the card free of network fetches.
const LOGO = `data:image/png;base64,${readFileSync(join(process.cwd(), 'public/favicon-96.png')).toString('base64')}`

export function renderLandingOg(c: Pick<LandingConfig, 'h1' | 'art'>) {
  const { source, background } = getSample(c.art.sample)
  // Wide enough to fill the card, for scenes that run past their own frame.
  const card = source.replace(/viewBox="0 0 (\d+) \1"/, (_, size) => {
    const [width, height] = [CARD.width, CARD.height].map(side => side / DRAWING * Number(size))
    return `viewBox="${(size - width) / 2} ${(size - height) / 2} ${width} ${height}"`
  })
  const drawing = `data:image/svg+xml;base64,${Buffer.from(card).toString('base64')}`
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', gap: 16, padding: 24, background: '#ECEDEF', fontFamily: 'sans-serif' }}>
        <div style={{ width: 672, height: 582, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 48, borderRadius: 40, background: '#FFFFFF' }}>
          <div style={{ fontSize: c.h1.length > 44 ? 58 : 68, fontWeight: 700, lineHeight: 1.06, letterSpacing: -2.5, color: INK }}>{c.h1}</div>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- satori only renders <img> */}
            <img src={LOGO} width={44} height={44} alt="" />
            <div style={{ marginLeft: 14, fontSize: 30, fontWeight: 600, color: INK }}>Reframe</div>
            <div style={{ marginLeft: 18, fontSize: 24, color: MUTED }}>reframeo.com</div>
          </div>
        </div>
        <div style={{ ...CARD, display: 'flex', overflow: 'hidden', borderRadius: 40, background }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- satori only renders <img> */}
          <img src={drawing} {...CARD} alt="" />
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  )
}

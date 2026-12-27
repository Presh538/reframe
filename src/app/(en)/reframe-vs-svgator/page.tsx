/**
 * /reframe-vs-svgator — comparison page.
 * Server-rendered, crawlable content that links into the editor. See Landing.tsx.
 */

import { LandingPage, buildLandingMetadata } from '@/components/seo/Landing'
import { config } from './content'

export const metadata = buildLandingMetadata(config, { locale: 'en', id: '/reframe-vs-svgator' })

export default function Page() {
  return <LandingPage config={config} locale="en" id="/reframe-vs-svgator" />
}

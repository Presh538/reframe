/**
 * /animate-svg-with-ai — SEO landing page targeting "animate SVG with AI".
 * Server-rendered, crawlable content that links into the editor. See Landing.tsx.
 */

import { LandingPage, buildLandingMetadata } from '@/components/seo/Landing'
import { config } from './content'

export const metadata = buildLandingMetadata(config, { locale: 'en', id: '/animate-svg-with-ai' })

export default function Page() {
  return <LandingPage config={config} locale="en" id="/animate-svg-with-ai" />
}

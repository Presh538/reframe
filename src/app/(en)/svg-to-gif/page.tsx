/**
 * /svg-to-gif — SEO landing page targeting "SVG to GIF".
 * Server-rendered, crawlable content that links into the editor. See Landing.tsx.
 */

import { LandingPage, buildLandingMetadata } from '@/components/seo/Landing'
import { config } from './content'

export const metadata = buildLandingMetadata(config, { locale: 'en', id: '/svg-to-gif' })

export default function Page() {
  return <LandingPage config={config} locale="en" id="/svg-to-gif" />
}

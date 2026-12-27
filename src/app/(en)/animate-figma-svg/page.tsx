import { LandingPage, buildLandingMetadata } from '@/components/seo/Landing'
import { config } from './content'

export const metadata = buildLandingMetadata(config, { locale: 'en', id: '/animate-figma-svg' })

export default function Page() {
  return <LandingPage config={config} locale="en" id="/animate-figma-svg" />
}

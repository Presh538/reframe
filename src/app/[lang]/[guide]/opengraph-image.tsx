import { notFound } from 'next/navigation'
import { renderLandingOg } from '@/components/seo/landing-og'
import { allGuides, readGuide, type GuideParams } from './guides'

export const alt = 'Reframe'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
export const generateStaticParams = allGuides

export default async function Image(props: GuideParams) {
  const guide = await readGuide(props)
  if (!guide) notFound()
  return renderLandingOg(guide.config)
}

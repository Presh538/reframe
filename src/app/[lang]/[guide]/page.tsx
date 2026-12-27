import { notFound } from 'next/navigation'
import { LandingPage, buildLandingMetadata } from '@/components/seo/Landing'
import { allGuides, readGuide, type GuideParams } from './guides'

export const dynamicParams = false
export const generateStaticParams = allGuides

export async function generateMetadata(props: GuideParams) {
  const guide = await readGuide(props)
  return guide ? buildLandingMetadata(guide.config, guide) : {}
}

export default async function GuidePage(props: GuideParams) {
  const guide = await readGuide(props)
  if (!guide) notFound()
  return <LandingPage {...guide} />
}

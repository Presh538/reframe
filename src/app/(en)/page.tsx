import type { Metadata } from 'next'
import { Home } from '@/components/site/Home'
import { languageLinks, siteUrl } from '@/lib/seo/links'

/** The site-wide title and description are written for this page. */
export const metadata: Metadata = { alternates: { canonical: siteUrl('/'), languages: languageLinks(null) } }

export default function HomePage() {
  return <Home locale="en" />
}

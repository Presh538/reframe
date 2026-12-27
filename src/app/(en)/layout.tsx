import { SiteRoot } from '@/components/site/SiteRoot'
import { siteMetadata, siteViewport } from '@/lib/seo/site'
import '../globals.css'

export const metadata = siteMetadata('en')
export const viewport = siteViewport

export default function EnglishLayout({ children }: { children: React.ReactNode }) {
  return <SiteRoot locale="en">{children}</SiteRoot>
}

import { SiteRoot } from '@/components/site/SiteRoot'
import NotFound, { metadata as notFoundMetadata } from './(en)/not-found'
import './globals.css'

/** For addresses that match no page. There is no single root layout to put one in, so it brings its own document. */
export const metadata = { ...notFoundMetadata, title: 'Page not found — Reframe' }

export default function GlobalNotFound() {
  return <SiteRoot locale="en"><NotFound /></SiteRoot>
}

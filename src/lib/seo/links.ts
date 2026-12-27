import { homePath } from '@/lib/i18n'
import { versionsOf, type GuideId } from './pages'

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://reframeo.com'

/** A full address. The homepage's has no trailing slash, as everywhere else on the site. */
export const siteUrl = (path: string) => path === '/' ? APP_URL : `${APP_URL}${path}`

/**
 * The hreflang links that tell search engines which page is the same one in
 * another language. Each page lists every version, itself included, and English
 * is the one for everyone else. `null` is the homepage.
 */
export function languageLinks(id: GuideId | null): Record<string, string> {
  const versions = Object.entries(versionsOf(id)).map(([locale, path]) => [locale, siteUrl(path)])
  return { ...Object.fromEntries(versions), 'x-default': siteUrl(id ?? homePath('en')) }
}

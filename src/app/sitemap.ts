import type { MetadataRoute } from 'next'
import { getCopy } from '@/content'
import { LOCALE_IDS, homePath } from '@/lib/i18n'
import { FILM } from '@/lib/seo/home'
import { siteUrl } from '@/lib/seo/links'
import { HOME_UPDATED, LEGAL_PAGES, guidePages } from '@/lib/seo/pages'

/** Every language's pages. Which page is which in another language is said once, in the pages themselves (languageLinks). */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...LOCALE_IDS.flatMap(locale => {
      const { film } = getCopy(locale)
      return [
        {
          url: siteUrl(homePath(locale)),
          lastModified: HOME_UPDATED[locale],
          changeFrequency: 'weekly' as const,
          priority: 1,
          videos: [{
            title: film.name,
            description: film.description,
            thumbnail_loc: siteUrl(FILM.poster),
            content_loc: siteUrl(FILM.video),
            duration: FILM.seconds,
            publication_date: FILM.uploaded,
          }],
        },
        ...guidePages(locale).map(({ path, updated }) => ({
          url: siteUrl(path),
          lastModified: updated,
          changeFrequency: 'monthly' as const,
          priority: 0.8,
        })),
      ]
    }),
    ...LEGAL_PAGES.map(({ path, updated }) => ({
      url: siteUrl(path),
      lastModified: updated,
      changeFrequency: 'yearly' as const,
      priority: 0.2,
    })),
  ]
}

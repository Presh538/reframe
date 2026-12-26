import type { MetadataRoute } from 'next'
import { FILM } from '@/lib/seo/home'
import { HOME_UPDATED, LANDING_PAGES, LEGAL_PAGES } from '@/lib/seo/pages'

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://reframeo.com'

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: APP_URL,
      lastModified: HOME_UPDATED,
      changeFrequency: 'weekly',
      priority: 1,
      videos: [{
        title: FILM.name,
        description: FILM.description,
        thumbnail_loc: `${APP_URL}${FILM.poster}`,
        content_loc: `${APP_URL}${FILM.video}`,
        duration: FILM.seconds,
        publication_date: FILM.uploaded,
      }],
    },
    ...LANDING_PAGES.map(({ path, updated }) => ({
      url: `${APP_URL}${path}`,
      lastModified: updated,
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    })),
    ...LEGAL_PAGES.map(({ path, updated }) => ({
      url: `${APP_URL}${path}`,
      lastModified: updated,
      changeFrequency: 'yearly' as const,
      priority: 0.2,
    })),
  ]
}

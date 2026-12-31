/** What every page of a language shares: its metadata, and the product described for search and answer engines. */
import { LEGAL } from '@/components/legal/legal-config'
import type { Metadata, Viewport } from 'next'
import { getCopy } from '@/content'
import { PRICE } from '@/lib/billing/offer'
import { LOCALES, LOCALE_IDS, homePath, type Locale } from '@/lib/i18n'
import { FILM, FILM_CHAPTERS } from './home'
import { siteUrl } from './links'

const APP_URL  = siteUrl('/')
const APP_NAME = 'Reframe'

// Self-hosted from /public (1200x630, about 360 KB, so chat apps such as
// WhatsApp, which drop images over about 600 KB, show it). Its words are
// English; other languages draw their own card (opengraph-image.tsx).
const OG_IMAGE = `${APP_URL}/og-image.jpg`

export function siteMetadata(locale: Locale): Metadata {
  const { title, description } = getCopy(locale).meta
  return {
    metadataBase: new URL(APP_URL),
    title: { default: title, template: `%s — ${APP_NAME}` },
    description,
    applicationName: APP_NAME,
    authors:   [{ name: APP_NAME, url: APP_URL }],
    creator:   APP_NAME,
    publisher: APP_NAME,
    category:  'Design Tools',
    openGraph: {
      type: 'website',
      url: siteUrl(homePath(locale)),
      siteName: APP_NAME,
      title,
      description,
      locale: LOCALES[locale].og,
      alternateLocale: LOCALE_IDS.filter(other => other !== locale).map(other => LOCALES[other].og),
      ...locale === 'en' && { images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: 'Reframe — Free SVG Animator Online', type: 'image/jpeg' }] },
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      ...locale === 'en' && { images: [OG_IMAGE] },
    },
    // Google Search Console.
    verification: { google: 'google49b892ae08a2d470' },
    icons: {
      icon: [{ url: '/favicon-96.png', sizes: '96x96', type: 'image/png' }],
      shortcut: '/favicon-96.png',
      apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
    },
    alternates: { canonical: siteUrl(homePath(locale)) },
  }
}

export const siteViewport: Viewport = {
  themeColor:   '#0D0D0D',
  colorScheme:  'dark',
  width:        'device-width',
  initialScale: 1,
}

/**
 * On every page: read by Google's rich results and by AI answer engines to
 * understand and recommend Reframe. The ids stay the same in every language,
 * because it is one product.
 */
export function siteJsonLd(locale: Locale) {
  const { meta } = getCopy(locale)
  const { offers } = meta
  const offer = ({ name, description }: { name: string; description: string }, price: string) =>
    ({ '@type': 'Offer', name, price, priceCurrency: 'USD', description })
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SoftwareApplication',
        '@id': `${APP_URL}/#software`,
        name: APP_NAME,
        alternateName: 'Reframe SVG Animator',
        url: siteUrl(homePath(locale)),
        description: meta.description,
        slogan: meta.tagline,
        applicationCategory: 'DesignApplication',
        applicationSubCategory: meta.category,
        operatingSystem: 'Web',
        browserRequirements: meta.requirements,
        // Freemium, so the range is declared rather than a bare 0: search results
        // and answer engines both read this, and "free" alone now understates
        // what is on sale while the Pro price alone would scare off the free tier.
        offers: {
          '@type': 'AggregateOffer',
          priceCurrency: 'USD',
          lowPrice: '0',
          highPrice: PRICE.pro.slice(1),
          offerCount: 4,
          offers: [
            offer(offers.free, '0'),
            offer(offers.credits, PRICE.credits.slice(1)),
            offer(offers.pass, PRICE.projectPass.slice(1)),
            offer(offers.pro, PRICE.pro.slice(1)),
          ],
        },
        screenshot: OG_IMAGE,
        image:      OG_IMAGE,
        logo:       `${APP_URL}/logo.svg`,
        featureList: meta.features,
        author: { '@id': `${APP_URL}/#org` },
      },
      {
        '@type': 'Organization',
        '@id': `${APP_URL}/#org`,
        name: APP_NAME,
        url: APP_URL,
        logo: `${APP_URL}/logo.svg`,
        description: meta.organization,
        sameAs: ['https://www.producthunt.com/products/reframe-3'],
        contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', email: LEGAL.contactEmail, url: `${APP_URL}/about` },
      },
      // Gives search results the site's name.
      {
        '@type': 'WebSite',
        '@id': `${APP_URL}/#website`,
        name: APP_NAME,
        alternateName: ['Reframe SVG Animator', 'reframeo.com'],
        url: APP_URL,
        inLanguage: LOCALE_IDS,
        publisher: { '@id': `${APP_URL}/#org` },
      },
    ],
  }
}

/** The homepage's how-to, film and questions. They repeat what the page shows. */
export function homeJsonLd(locale: Locale) {
  const { meta, film, what, faqs } = getCopy(locale)
  const url = siteUrl(homePath(locale))
  const chapters = FILM_CHAPTERS.map(({ id, at }) => ({
    ...film.chapters[id], at,
    // Film.tsx starts at `t`.
    url: `${url}${locale === 'en' ? '/' : ''}?t=${Math.ceil(at)}`,
  }))
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'HowTo',
        name: meta.howToName,
        description: meta.howToDescription,
        inLanguage: locale,
        totalTime: 'PT1M',
        video: { '@id': `${url}/#film` },
        step: chapters.map(({ title, text, url }, index) => ({ '@type': 'HowToStep', position: index + 1, name: title, text, url })),
      },
      {
        '@type': 'VideoObject',
        '@id': `${url}/#film`,
        name: film.name,
        description: film.description,
        thumbnailUrl: `${APP_URL}${FILM.poster}`,
        contentUrl: `${APP_URL}${FILM.video}`,
        uploadDate: `${FILM.uploaded}T00:00:00Z`,
        duration: `PT${FILM.seconds}S`,
        transcript: chapters.map(({ title, text }) => `${title}: ${text}`).join(' '),
        hasPart: chapters.map(({ title, at, url }, index) => ({
          '@type': 'Clip', name: title, startOffset: at, endOffset: chapters[index + 1]?.at ?? FILM.seconds, url,
        })),
      },
      {
        '@type': 'FAQPage',
        '@id': `${url}/#faq`,
        inLanguage: locale,
        mainEntity: [[what.title, what.text], ...faqs].map(([name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })),
      },
    ],
  }
}

import type { Metadata } from 'next'
import { HomeSections } from '@/components/start/HomeSections'
import { StartPage } from '@/components/start/StartPage'
import { FILM, FILM_CHAPTERS, HOME_FAQS, WHAT_IS_REFRAME } from '@/lib/seo/home'

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://reframeo.com'

/** The site-wide title and description in layout.tsx are written for this page. */
export const metadata: Metadata = { alternates: { canonical: APP_URL } }

/** Film.tsx starts at `t`. */
const chapterUrl = (at: number) => `${APP_URL}/?t=${Math.ceil(at)}`

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'HowTo',
      name: 'How to animate an SVG online with Reframe',
      description: 'Animate any SVG with an AI prompt or a ready-made style, and export it.',
      totalTime: 'PT1M',
      video: { '@id': `${APP_URL}/#film` },
      step: FILM_CHAPTERS.map(({ title, text, at }, index) => ({ '@type': 'HowToStep', position: index + 1, name: title, text, url: chapterUrl(at) })),
    },
    {
      '@type': 'VideoObject',
      '@id': `${APP_URL}/#film`,
      name: FILM.name,
      description: FILM.description,
      thumbnailUrl: `${APP_URL}${FILM.poster}`,
      contentUrl: `${APP_URL}${FILM.video}`,
      uploadDate: `${FILM.uploaded}T00:00:00Z`,
      duration: `PT${FILM.seconds}S`,
      transcript: FILM_CHAPTERS.map(({ title, text }) => `${title}: ${text}`).join(' '),
      hasPart: FILM_CHAPTERS.map(({ title, at }, index) => ({
        '@type': 'Clip', name: title, startOffset: at, endOffset: FILM_CHAPTERS[index + 1]?.at ?? FILM.seconds, url: chapterUrl(at),
      })),
    },
    {
      '@type': 'FAQPage',
      '@id': `${APP_URL}/#faq`,
      mainEntity: [['What is Reframe?', WHAT_IS_REFRAME], ...HOME_FAQS].map(([name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })),
    },
  ],
}

export default function HomePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <StartPage><HomeSections /></StartPage>
    </>
  )
}

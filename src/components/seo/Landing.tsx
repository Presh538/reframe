/**
 * The shared, server-rendered template for every guide and comparison page.
 *
 * The editor has no text for a search engine to read, so these pages are what
 * gets indexed and quoted. Each route only supplies its words (content.ts);
 * the layout, the metadata and the structured data are decided here, and the
 * structured data always repeats what the page shows.
 */
import { ArrowRightIcon } from '@phosphor-icons/react/ssr'
import type { Metadata } from 'next'
import Link from 'next/link'
import type { CSSProperties } from 'react'
import { HomeTracking } from '@/components/start/HomeTracking'
import { SiteFooter } from '@/components/start/SiteFooter'
import { SiteNav } from '@/components/start/SiteNav'
import { buttonClass } from '@/components/ui/Button'
import { getCopy } from '@/content'
import { LOCALES, editorPath, fill, homePath, homeSection, type Locale } from '@/lib/i18n'
import { languageLinks, siteUrl } from '@/lib/seo/links'
import { findGuide, guideGroups, guidePages, type GuideId } from '@/lib/seo/pages'
import { getSample, sampleMarkup } from '@/lib/start/samples'
import styles from './Landing.module.css'

const APP_NAME = 'Reframe'

/** Which guide, in which language. The page list knows its address and date. */
type Place = { locale: Locale; id: GuideId }

export interface LandingConfig {
  /** <title> + OG/Twitter title. */
  title: string
  /** Meta description + OG/Twitter description. */
  description: string
  /** Main H1. */
  h1: string
  /** Hero paragraph under the H1. */
  heroSubhead: string
  /** Primary CTA label (links to editor). */
  primaryCta: string
  /** Section: "How to…" heading + subhead. */
  howHeading: string
  howSubhead: string
  /** 4 steps: [title, body]. */
  steps: [string, string][]
  /** Section: "Why…" heading + paragraphs. */
  whyHeading: string
  whyParagraphs: string[]
  /** FAQ: [question, answer]. Mirrored into FAQPage schema. */
  faqs: [string, string][]
  /** Final CTA heading + subhead. */
  finalHeading: string
  finalSubhead: string
  /** Breadcrumb label for this page. */
  breadcrumbName: string
  /** HowTo schema name + description. */
  howToName: string
  howToDescription: string
  /**
   * Optional code walkthrough, rendered between "How" and "Why". Used by guide
   * pages; each block is a short explanation, a snippet, and an optional note.
   */
  codeHeading?: string
  codeSections?: { heading: string; body: string; code: string; note?: string }[]
  /** The sample shown moving beside the title, and what to say about it. */
  art: { sample: string; caption: string }
  /** Optional tables of facts, rendered right after the hero. The first column names the row. */
  tables?: { heading: string; intro: string; columns: string[]; rows: string[][]; note?: string }[]
  /** Where facts about other products come from, with the date they were read. */
  sources?: { about: string; checkedOn: string; links: [string, string][] }
  /**
   * Optional side-by-side table for comparison pages, rendered right after the
   * hero. Rows are [feature, Reframe, competitor]. Every competitor claim must
   * come from one of `sources`, checked on `checkedOn`.
   */
  comparison?: {
    heading: string
    competitor: string
    rows: [string, string, string][]
    checkedOn: string
    sources: [string, string][]
  }
}

/** Build Next.js Metadata for a landing page from its config. */
export function buildLandingMetadata(c: LandingConfig, { locale, id }: Place): Metadata {
  const pageUrl = siteUrl(findGuide(locale, id)!.path)
  return {
    // Absolute: the config title already ends in "| Reframe", and the root
    // layout's template would append "— Reframe" a second time.
    title:       { absolute: c.title },
    description: c.description,
    alternates:  { canonical: pageUrl, languages: languageLinks(id) },
    openGraph: {
      type:        'website',
      url:         pageUrl,
      siteName:    APP_NAME,
      locale:      LOCALES[locale].og,
      title:       c.title,
      description: c.description,
      // images come from the route's opengraph-image.tsx (a per-page card).
    },
    twitter: {
      card:        'summary_large_image',
      title:       c.title,
      description: c.description,
      // No images: X falls back to og:image, the per-page card.
    },
    robots: { index: true, follow: true },
  }
}

function buildJsonLd(c: LandingConfig, { locale, id }: Place) {
  const { path, updated } = findGuide(locale, id)!
  const pageUrl = siteUrl(path)
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${pageUrl}/#webpage`,
        url: pageUrl,
        name: c.title,
        description: c.description,
        isPartOf: { '@id': `${siteUrl('/')}/#website` },
        about: { '@id': `${siteUrl('/')}/#software` },
        publisher: { '@id': `${siteUrl('/')}/#org` },
        inLanguage: locale,
        dateModified: updated,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: getCopy(locale).guide.home, item: siteUrl(homePath(locale)) },
          { '@type': 'ListItem', position: 2, name: c.breadcrumbName, item: pageUrl },
        ],
      },
      {
        '@type': 'HowTo',
        name: c.howToName,
        description: c.howToDescription,
        step: c.steps.map(([name, text], i) => ({
          '@type': 'HowToStep', position: i + 1, name, text,
        })),
      },
      {
        '@type': 'FAQPage',
        '@id': `${pageUrl}/#faq`,
        mainEntity: c.faqs.map(([q, a]) => ({
          '@type': 'Question',
          name: q,
          acceptedAnswer: { '@type': 'Answer', text: a },
        })),
      },
    ],
  }
}

const longDate = (date: string, locale: Locale) =>
  new Intl.DateTimeFormat(LOCALES[locale].dates, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(date))

/** Guides from the same group first: they answer the likeliest next question. */
function related({ locale, id }: Place) {
  const group = guideGroups(locale).find(({ pages }) => pages.some(page => page.id === id))
  const others = [...(group?.pages ?? []), ...guidePages(locale)].filter(page => page.id !== id)
  return [...new Set(others)].slice(0, 4)
}

function FactTable({ columns, rows }: { columns: string[]; rows: string[][] }) {
  return (
    <div className={styles.tableBox}>
      <table className={styles.table}>
        <thead><tr>{columns.map((column, index) => <th key={index} scope="col">{column}</th>)}</tr></thead>
        <tbody>
          {rows.map(([name, ...cells]) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              {cells.map((cell, index) => <td key={index} data-label={columns[index + 1]}>{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Sources({ about, checkedOn, links, locale }: { about: string; checkedOn: string; links: [string, string][]; locale: Locale }) {
  const copy = getCopy(locale).guide
  return (
    <p className={styles.note}>
      {fill(copy.sources, { about, date: checkedOn })}{' '}
      {links.map(([label, url], index) => (
        <span key={url}>{index > 0 && ', '}<a href={url} target="_blank" rel="noopener noreferrer">{label}</a></span>
      ))}
      . {copy.sourcesNote}
    </p>
  )
}

export function LandingPage({ config: c, locale, id }: { config: LandingConfig } & Place) {
  const place = { locale, id }
  const { guide: copy, nav, samples, faqTitle } = getCopy(locale)
  const sample = getSample(c.art.sample)
  const { updated } = findGuide(locale, id)!
  const editor = editorPath(locale)

  return (
    <main className={`${styles.page} scrollbar-thin`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(buildJsonLd(c, place)) }} />
      <HomeTracking />
      <SiteNav locale={locale} copy={nav} />

      <div className={styles.sections}>
        <section className={styles.hero} data-hero>
          <div className={styles.heroText}>
            <nav aria-label={copy.breadcrumb} className={styles.crumbs}>
              <Link href={homePath(locale)}>{copy.home}</Link><span aria-hidden="true">/</span><span aria-current="page">{c.breadcrumbName}</span>
            </nav>
            <h1>{c.h1}</h1>
            <p className={styles.lead}>{c.heroSubhead}</p>
            <div className={styles.actions}>
              <Link href={editor} data-track="guide:hero" className={buttonClass({ variant: 'primary', size: 'xl' })}>{c.primaryCta}</Link>
              <Link href={homeSection(locale, 'how')} data-track="guide:film" className={buttonClass({ size: 'xl' })}>{copy.watch}</Link>
            </div>
            <p className={styles.updated}>{copy.updated} <time dateTime={updated}>{longDate(updated, locale)}</time></p>
          </div>
          <figure className={styles.art} style={{ '--tile': sample.background } as CSSProperties}>
            <div role="img" aria-label={fill(copy.art, { name: samples[c.art.sample as keyof typeof samples] })} dangerouslySetInnerHTML={{ __html: sampleMarkup(sample) }} />
            <figcaption>{c.art.caption}</figcaption>
          </figure>
        </section>

        {c.comparison && (
          <section>
            <h2>{c.comparison.heading}</h2>
            <FactTable columns={['', APP_NAME, c.comparison.competitor]} rows={c.comparison.rows} />
            <Sources about={c.comparison.competitor} checkedOn={c.comparison.checkedOn} links={c.comparison.sources} locale={locale} />
          </section>
        )}

        {c.tables?.map(({ heading, intro, columns, rows, note }) => (
          <section key={heading}>
            <h2>{heading}</h2>
            <p className={styles.intro}>{intro}</p>
            <FactTable columns={columns} rows={rows} />
            {note && <p className={styles.note}>{note}</p>}
          </section>
        ))}

        <section className={styles.split}>
          <div>
            <h2>{c.howHeading}</h2>
            <p className={styles.intro}>{c.howSubhead}</p>
          </div>
          <ol className={styles.steps}>
            {c.steps.map(([title, body]) => <li key={title}><h3>{title}</h3><p>{body}</p></li>)}
          </ol>
        </section>

        {c.codeSections && c.codeSections.length > 0 && (
          <section className={styles.split}>
            <h2>{c.codeHeading}</h2>
            <div className={styles.codes}>
              {c.codeSections.map(({ heading, body, code, note }) => (
                <div key={heading}>
                  <h3>{heading}</h3>
                  <p>{body}</p>
                  <pre className="scrollbar-thin" tabIndex={0}><code>{code}</code></pre>
                  {note && <p>{note}</p>}
                </div>
              ))}
            </div>
          </section>
        )}

        <section className={styles.split}>
          <h2>{c.whyHeading}</h2>
          <div className={styles.prose}>
            {c.whyParagraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
            {c.sources && <Sources {...c.sources} locale={locale} />}
          </div>
        </section>

        <section className={styles.split}>
          <h2>{faqTitle}</h2>
          <div className={styles.faqs}>
            {c.faqs.map(([question, answer]) => <div key={question}><h3>{question}</h3><p>{answer}</p></div>)}
          </div>
        </section>

        <section>
          <h2>{copy.related}</h2>
          <ul className={styles.related}>
            {related(place).map(({ path, label }) => (
              <li key={path}><Link href={path} data-track={`guide:${path}`}>{label}<ArrowRightIcon size={16} aria-hidden="true" /></Link></li>
            ))}
          </ul>
        </section>

        <section className={styles.closing}>
          <h2>{c.finalHeading}</h2>
          <p>{c.finalSubhead}</p>
          <Link href={editor} data-track="guide:closing" className={buttonClass({ variant: 'primary', size: 'xl' })}>{c.primaryCta}</Link>
        </section>

        <SiteFooter locale={locale} guide={id} />
      </div>
    </main>
  )
}

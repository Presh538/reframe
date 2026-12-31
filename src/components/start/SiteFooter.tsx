import Link from 'next/link'
import { LEGAL } from '@/components/legal/legal-config'
import { getCopy } from '@/content'
import { LOCALES, LOCALE_IDS, homePath, type Locale } from '@/lib/i18n'
import { guideGroups, versionsOf, type GuideId } from '@/lib/seo/pages'
import styles from './SiteFooter.module.css'

/** Closes the homepage and every guide, and links them all to each other and to their other languages. */
export function SiteFooter({ locale, guide }: { locale: Locale; guide: GuideId | null }) {
  const { footer: copy, nav } = getCopy(locale)
  const versions = versionsOf(guide)
  /** These pages are in English only. */
  const legal = locale === 'en' ? undefined : 'en'
  return (
    <footer className={styles.footer}>
      <div className={styles.about}>
        <img src="/figma-icons/reframe-mark.svg" alt="" width={40} height={40} />
        <p>{copy.line}</p>
      </div>
      <nav aria-label={copy.all} className={styles.guides}>
        {guideGroups(locale).filter(({ pages }) => pages.length).map(({ id, pages }) => (
          <div key={id}>
            <h2>{nav.groups[id]}</h2>
            <ul>{pages.map(page => <li key={page.path}><Link href={page.path} data-track={`footer:${page.path}`}>{page.label}</Link></li>)}</ul>
          </div>
        ))}
      </nav>
      <div className={styles.legal}>
        <span>© {new Date().getFullYear()} Reframe</span>
        <Link href="/about" hrefLang={legal}>{copy.about}</Link>
        <a href={`mailto:${LEGAL.contactEmail}`}>{copy.contact}</a>
        <Link href="/privacy" hrefLang={legal}>{copy.privacy}</Link>
        <Link href="/terms" hrefLang={legal}>{copy.terms}</Link>
        <a href="https://www.producthunt.com/products/reframe-3" target="_blank" rel="noopener">Product Hunt</a>
        <nav aria-label={copy.languages} className={styles.languages}>
          {LOCALE_IDS.map(id => (
            // A guide that isn't written in a language yet leads to that language's homepage.
            <Link key={id} href={versions[id] ?? homePath(id)} hrefLang={id} lang={id} prefetch={false} aria-current={id === locale ? 'true' : undefined} data-track={`language:${id}`}>{LOCALES[id].name}</Link>
          ))}
        </nav>
      </div>
    </footer>
  )
}

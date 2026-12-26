import Link from 'next/link'
import { GUIDE_GROUPS } from '@/lib/seo/pages'
import styles from './SiteFooter.module.css'

/** Closes the homepage and every guide, and links them all to each other. */
export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.about}>
        <img src="/figma-icons/reframe-mark.svg" alt="" width={40} height={40} />
        <p>Reframe turns still SVGs into motion, in your browser.</p>
      </div>
      <nav aria-label="All guides" className={styles.guides}>
        {GUIDE_GROUPS.map(({ name, pages }) => (
          <div key={name}>
            <h2>{name}</h2>
            <ul>{pages.map(page => <li key={page.path}><Link href={page.path} data-track={`footer:${page.path}`}>{page.label}</Link></li>)}</ul>
          </div>
        ))}
      </nav>
      <div className={styles.legal}>
        <span>© {new Date().getFullYear()} Reframe</span>
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Terms</Link>
        <a href="https://www.producthunt.com/products/reframe-3" target="_blank" rel="noopener">Product Hunt</a>
      </div>
    </footer>
  )
}

'use client'

import { ArrowRightIcon, CaretDownIcon, ListIcon, XIcon } from '@phosphor-icons/react/ssr'
import Link from 'next/link'
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { AuthControl } from '@/components/editor/AuthControl'
import { ThemeToggle } from '@/components/editor/ThemeToggle'
import { buttonClass } from '@/components/ui/Button'
import type { SiteCopy } from '@/content/en'
import { editorPath, homePath, homeSection, type Locale } from '@/lib/i18n'
import { guideGroups, guidePath, type GuideGroup, type GuideId } from '@/lib/seo/pages'
import { setAppTheme, useAppTheme } from '@/lib/theme'
import styles from './SiteNav.module.css'

/** Sections of the homepage. The first is in the Product menu, and on phones they all lead the menu. */
const SECTIONS = ['how', 'styles', 'uses', 'pricing'] as const
const PLAIN = SECTIONS.slice(2)

export type NavCopy = SiteCopy['nav']
type Card = { sample: string; colour: string; dark?: boolean; title: keyof NavCopy['cards']; href: GuideId | `#${string}` }
type Panel = { id: 'product' | 'guides'; cards: Card[]; groups: GuideGroup[] }

/** A card's `#section` is on the homepage. */
const PANELS: Panel[] = [
  {
    id: 'product', groups: ['animate'],
    cards: [
      { sample: 'buddy', colour: '#C9B6FF', title: 'ai', href: '/animate-svg-with-ai' },
      { sample: 'bloom', colour: '#2B0A33', dark: true, title: 'styles', href: '#styles' },
      { sample: 'player', colour: '#0E0E13', dark: true, title: 'formats', href: '#formats' },
    ],
  },
  {
    id: 'guides', groups: ['export', 'compare'],
    cards: [
      { sample: 'planet', colour: '#070919', dark: true, title: 'measured', href: '/animated-svg-vs-lottie-vs-gif' },
      { sample: 'layers', colour: '#0B3B34', dark: true, title: 'figma', href: '/animate-figma-svg' },
    ],
  },
]

/** `menu` is the phone's: every panel at once, without the cards. */
type Open = Panel['id'] | 'menu' | null

const SHEET = 'site-menu'
const noExport = () => {}

/** The bar on the homepage and the guides. Its menus drop out of it, across the full width. */
export function SiteNav({ locale, copy, home = false }: { locale: Locale; copy: NavCopy; home?: boolean }) {
  const theme = useAppTheme()
  const barRef = useRef<HTMLElement>(null)
  const timer = useRef<number>(undefined)
  /** Opened by a press, so a second press closes it. A hover followed by a press should not. */
  const pressed = useRef(false)
  const [open, setOpen] = useState<Open>(null)
  const [art, setArt] = useState<Record<string, string>>({})
  const [current, setCurrent] = useState<string | null>(null)
  const [pastHero, setPastHero] = useState(false)
  const section = (id: string) => home ? `#${id}` : homeSection(locale, id)
  const at = (href: Card['href']) => href.startsWith('#') ? section(href.slice(1)) : guidePath(locale, href as GuideId)

  useEffect(() => {
    const sections = new IntersectionObserver(entries => {
      for (const { isIntersecting, target } of entries) {
        setCurrent(now => isIntersecting ? target.id : now === target.id ? null : now)
      }
    }, { rootMargin: '-45% 0px -54% 0px' })
    PLAIN.forEach(id => { const target = document.getElementById(id); if (target) sections.observe(target) })
    const hero = new IntersectionObserver(([entry]) => setPastHero(!entry.isIntersecting))
    const start = document.querySelector('[data-hero]')
    if (start) hero.observe(start)
    return () => { sections.disconnect(); hero.disconnect(); window.clearTimeout(timer.current) }
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      const trigger = barRef.current?.querySelector<HTMLElement>(`[data-opens='${open}']`)
      if (barRef.current?.contains(document.activeElement)) trigger?.focus()
      setOpen(null)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  /** The drawings load the first time someone reaches for a menu, so guides stay light. */
  const loadArt = async () => {
    if (Object.keys(art).length) return
    const { getSample, sampleMarkup } = await import('@/lib/start/samples')
    setArt(Object.fromEntries(PANELS.flatMap(panel => panel.cards).map(({ sample }) => [sample, sampleMarkup({ ...getSample(sample), id: `nav-${sample}` })])))
  }

  const show = (next: Open) => { window.clearTimeout(timer.current); void loadArt(); setOpen(next) }
  const close = () => { window.clearTimeout(timer.current); pressed.current = false; setOpen(null) }
  const press = (next: Open) => {
    if (open === next && pressed.current) { close(); return }
    pressed.current = true
    show(next)
  }
  const later = (event: PointerEvent, action: () => void, wait: number) => {
    if (event.pointerType !== 'mouse') return
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(action, wait)
  }
  const leave = (event: PointerEvent) => { if (open !== 'menu') later(event, close, 220) }

  return (
    <header
      ref={barRef}
      className={styles.bar}
      data-open={open ?? undefined}
      onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) close() }}
    >
      <div className={styles.scrim} aria-hidden="true" onClick={close} />
      <div className={styles.sheet} onPointerLeave={leave} onPointerEnter={() => { if (open) window.clearTimeout(timer.current) }}>
        <div className={styles.inner}>
          <Link href={homePath(locale)} className={styles.brand} aria-label={copy.home} onClick={close}>
            <img src="/figma-icons/reframe-mark.svg" alt="" width={28} height={28} />
            <img src="/figma-icons/reframe-wordmark.svg" alt="" width={60} height={12} />
          </Link>

          <nav className={styles.links} aria-label={copy.main}>
            {PANELS.map(({ id }) => (
              <button
                key={id}
                type="button"
                data-opens={id}
                aria-expanded={open === id}
                aria-controls={SHEET}
                className={styles.link}
                onPointerEnter={event => { void loadArt(); later(event, () => show(id), open ? 40 : 90) }}
                onClick={() => press(id)}
                onKeyDown={event => {
                  // The menu sits after the whole bar in the page, so Tab steps straight into it.
                  if (event.key !== 'Tab' || event.shiftKey || open !== id) return
                  event.preventDefault()
                  barRef.current?.querySelector<HTMLElement>(`[data-panel='${id}'] a`)?.focus()
                }}
              >
                {copy[id]}<CaretDownIcon size={12} weight="bold" aria-hidden="true" />
              </button>
            ))}
            {PLAIN.map(id => (
              <a key={id} href={section(id)} data-track={`header:${id}`} aria-current={current === id ? 'true' : undefined} className={styles.link} onPointerEnter={leave} onClick={close}>{copy[id]}</a>
            ))}
          </nav>

          <div className={styles.account}>
            <ThemeToggle theme={theme} onChange={setAppTheme} toLight={copy.toLight} toDark={copy.toDark} />
            <AuthControl onOpenExport={noExport} signIn={copy.signIn} />
            {/* The hero has its own main action, so this one waits until that is out of sight. */}
            <Link href={editorPath(locale)} data-track="header:editor" className={`${buttonClass({ variant: pastHero ? 'primary' : 'secondary', size: 'sm' })} ${styles.editor}`}>{copy.editor}</Link>
            <button type="button" data-opens="menu" aria-label={open === 'menu' ? copy.closeMenu : copy.menu} aria-expanded={open === 'menu'} aria-controls={SHEET} className={`${buttonClass({ size: 'sm', iconOnly: true })} ${styles.burger}`} onClick={() => press('menu')}>
              {open === 'menu' ? <XIcon size={18} aria-hidden="true" /> : <ListIcon size={18} aria-hidden="true" />}
            </button>
          </div>
        </div>

        <div id={SHEET} className={styles.drop}>
          <div className={styles.dropInner}>
            <nav className={styles.sections} aria-label={copy.sections}>
              {SECTIONS.map(id => <a key={id} href={section(id)} data-track={`menu:${id}`} onClick={close}>{copy[id]}</a>)}
              {/* Phones have no room for it in the bar. */}
              <Link href={editorPath(locale)} data-track="menu:editor" className={`${buttonClass({ variant: 'primary', size: 'lg' })} ${styles.menuEditor}`} onClick={close}>{copy.editor}</Link>
            </nav>
            {PANELS.map(({ id, cards, groups }) => (
              <nav key={id} className={styles.panel} data-panel={id} aria-label={copy[id]}>
                {cards.map(({ sample, colour, dark, title, href }) => (
                  <Link key={href} href={at(href)} data-track={`menu:${href}`} className={styles.card} data-dark={dark} style={{ '--tile': colour } as CSSProperties} onClick={close}>
                    <span className={styles.cardArt} aria-hidden="true" dangerouslySetInnerHTML={{ __html: art[sample] ?? '' }} />
                    <span className={styles.cardTitle}>{copy.cards[title]}<ArrowRightIcon size={18} weight="bold" aria-hidden="true" /></span>
                  </Link>
                ))}
                {guideGroups(locale).filter(group => groups.includes(group.id) && group.pages.length).map(group => (
                  <div key={group.id} className={styles.group}>
                    <p>{copy.groups[group.id]}</p>
                    <ul>{group.pages.map(page => <li key={page.path}><Link href={page.path} data-track={`menu:${page.path}`} onClick={close}>{page.label}</Link></li>)}</ul>
                    {id === 'product' && <a href={section('how')} data-track="menu:how" className={`${buttonClass({ size: 'sm' })} ${styles.more}`} onClick={close}>{copy.seeHow}</a>}
                  </div>
                ))}
              </nav>
            ))}
          </div>
        </div>
      </div>
    </header>
  )
}

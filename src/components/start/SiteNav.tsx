'use client'

import { ArrowRightIcon, CaretDownIcon, ListIcon, XIcon } from '@phosphor-icons/react/ssr'
import Link from 'next/link'
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { AuthControl } from '@/components/editor/AuthControl'
import { ThemeToggle } from '@/components/editor/ThemeToggle'
import { buttonClass } from '@/components/ui/Button'
import { EDITOR_PATH } from '@/lib/routes'
import { GUIDE_GROUPS } from '@/lib/seo/pages'
import { setAppTheme, useAppTheme } from '@/lib/theme'
import styles from './SiteNav.module.css'

/** Sections of the homepage. The first is in the Product menu, and on phones they all lead the menu. */
const SECTIONS = [['how', 'How it works'], ['styles', 'Styles'], ['uses', 'Examples'], ['pricing', 'Pricing']] as const
const PLAIN = SECTIONS.slice(2)

type Card = { sample: string; colour: string; dark?: boolean; title: string; href: string }
type Panel = { id: 'product' | 'guides'; name: string; cards: Card[]; groups: string[] }

/** A card's `#section` is on the homepage. */
const PANELS: Panel[] = [
  {
    id: 'product', name: 'Product', groups: ['Animate'],
    cards: [
      { sample: 'buddy', colour: '#C9B6FF', title: 'Say it, and it moves', href: '/animate-svg-with-ai' },
      { sample: 'bloom', colour: '#2B0A33', dark: true, title: '35 ready-made styles', href: '#styles' },
      { sample: 'player', colour: '#0E0E13', dark: true, title: 'SVG, Lottie, GIF or WebM', href: '#formats' },
    ],
  },
  {
    id: 'guides', name: 'Guides', groups: ['Export', 'Compare'],
    cards: [
      { sample: 'planet', colour: '#070919', dark: true, title: 'Four formats, measured', href: '/animated-svg-vs-lottie-vs-gif' },
      { sample: 'layers', colour: '#0B3B34', dark: true, title: 'From Figma to a moving file', href: '/animate-figma-svg' },
    ],
  },
]

/** `menu` is the phone's: every panel at once, without the cards. */
type Open = Panel['id'] | 'menu' | null

const SHEET = 'site-menu'
const noExport = () => {}

/** The bar on the homepage and the guides. Its menus drop out of it, across the full width. */
export function SiteNav({ home = false }: { home?: boolean }) {
  const theme = useAppTheme()
  const barRef = useRef<HTMLElement>(null)
  const timer = useRef<number>(undefined)
  /** Opened by a press, so a second press closes it. A hover followed by a press should not. */
  const pressed = useRef(false)
  const [open, setOpen] = useState<Open>(null)
  const [art, setArt] = useState<Record<string, string>>({})
  const [current, setCurrent] = useState<string | null>(null)
  const [pastHero, setPastHero] = useState(false)
  const base = home ? '' : '/'
  const at = (href: string) => href.startsWith('#') ? `${base}${href}` : href

  useEffect(() => {
    const sections = new IntersectionObserver(entries => {
      for (const { isIntersecting, target } of entries) {
        setCurrent(now => isIntersecting ? target.id : now === target.id ? null : now)
      }
    }, { rootMargin: '-45% 0px -54% 0px' })
    PLAIN.forEach(([id]) => { const section = document.getElementById(id); if (section) sections.observe(section) })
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
          <Link href="/" className={styles.brand} aria-label="Reframe home" onClick={close}>
            <img src="/figma-icons/reframe-mark.svg" alt="" width={28} height={28} />
            <img src="/figma-icons/reframe-wordmark.svg" alt="" width={60} height={12} />
          </Link>

          <nav className={styles.links} aria-label="Main">
            {PANELS.map(({ id, name }) => (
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
                {name}<CaretDownIcon size={12} weight="bold" aria-hidden="true" />
              </button>
            ))}
            {PLAIN.map(([id, label]) => (
              <a key={id} href={`${base}#${id}`} data-track={`header:${id}`} aria-current={current === id ? 'true' : undefined} className={styles.link} onPointerEnter={leave} onClick={close}>{label}</a>
            ))}
          </nav>

          <div className={styles.account}>
            <ThemeToggle theme={theme} onChange={setAppTheme} />
            <AuthControl onOpenExport={noExport} />
            {/* The hero has its own main action, so this one waits until that is out of sight. */}
            <Link href={EDITOR_PATH} data-track="header:editor" className={`${buttonClass({ variant: pastHero ? 'primary' : 'secondary', size: 'sm' })} ${styles.editor}`}>Open editor</Link>
            <button type="button" data-opens="menu" aria-label={open === 'menu' ? 'Close menu' : 'Menu'} aria-expanded={open === 'menu'} aria-controls={SHEET} className={`${buttonClass({ size: 'sm', iconOnly: true })} ${styles.burger}`} onClick={() => press('menu')}>
              {open === 'menu' ? <XIcon size={18} aria-hidden="true" /> : <ListIcon size={18} aria-hidden="true" />}
            </button>
          </div>
        </div>

        <div id={SHEET} className={styles.drop}>
          <div className={styles.dropInner}>
            <nav className={styles.sections} aria-label="Sections">
              {SECTIONS.map(([id, label]) => <a key={id} href={`${base}#${id}`} data-track={`menu:${id}`} onClick={close}>{label}</a>)}
            </nav>
            {PANELS.map(({ id, name, cards, groups }) => (
              <nav key={id} className={styles.panel} data-panel={id} aria-label={name}>
                {cards.map(({ sample, colour, dark, title, href }) => (
                  <Link key={href} href={at(href)} data-track={`menu:${href}`} className={styles.card} data-dark={dark} style={{ '--tile': colour } as CSSProperties} onClick={close}>
                    <span className={styles.cardArt} aria-hidden="true" dangerouslySetInnerHTML={{ __html: art[sample] ?? '' }} />
                    <span className={styles.cardTitle}>{title}<ArrowRightIcon size={18} weight="bold" aria-hidden="true" /></span>
                  </Link>
                ))}
                {GUIDE_GROUPS.filter(group => groups.includes(group.name)).map(group => (
                  <div key={group.name} className={styles.group}>
                    <p>{group.name}</p>
                    <ul>{group.pages.map(page => <li key={page.path}><Link href={page.path} data-track={`menu:${page.path}`} onClick={close}>{page.label}</Link></li>)}</ul>
                    {id === 'product' && <a href={`${base}#how`} data-track="menu:how" className={`${buttonClass({ size: 'sm' })} ${styles.more}`} onClick={close}>See how it works</a>}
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

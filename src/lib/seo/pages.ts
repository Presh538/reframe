/**
 * The site's indexable pages, in every language, in one place.
 *
 * Feeds the sitemap, the menu, the footer and the links between languages, so
 * a new landing page only needs adding here to be linked and listed everywhere.
 *
 * `updated` is the date the page's content last changed. Bump it when the
 * copy changes, not on every deploy: a lastmod that moves with each build
 * teaches Google to ignore it.
 */
import { LOCALE_IDS, editorPath, homePath, type Locale } from '@/lib/i18n'

export type GuideId = keyof typeof ENGLISH
/** `id` is the English address. It ties the same page together across languages. */
export type SitePage = { id: GuideId; path: string; label: string; updated: string }

const ENGLISH = {
  '/animate-svg-with-ai':   ['Animate SVG with AI',   '2026-12-26'],
  '/svg-to-gif':            ['SVG to GIF',            '2026-12-26'],
  '/svg-to-lottie':         ['SVG to Lottie',         '2026-12-26'],
  '/free-svg-animator':     ['Free SVG animator',     '2026-12-26'],
  '/animated-svg-logo':     ['Animated SVG logo',     '2026-12-26'],
  '/svg-loading-animation': ['SVG loading animation', '2026-12-26'],
  '/animate-svg-icon':      ['Animate SVG icon',      '2026-12-26'],
  '/lottie-react':          ['Lottie in React',       '2026-12-26'],
  '/animated-svg-vs-lottie-vs-gif': ['Animated SVG vs Lottie vs GIF', '2026-12-26'],
  '/animate-figma-svg':     ['Animate a Figma design', '2026-12-26'],
  '/reframe-vs-svgator':        ['Reframe vs SVGator',        '2026-12-26'],
  '/reframe-vs-lottie-creator': ['Reframe vs Lottie Creator', '2026-12-26'],
  '/reframe-vs-jitter':         ['Reframe vs Jitter',         '2026-12-26'],
} satisfies Record<string, [label: string, updated: string]>

/**
 * The other languages. The address holds the words people search for in that
 * language. A guide that is left out simply doesn't exist there: menus skip it
 * and links go to the English one.
 */
const TRANSLATED: Record<Exclude<Locale, 'en'>, Partial<Record<GuideId, [slug: string, label: string, updated: string]>>> = {
  es: {
    '/animate-svg-with-ai':   ['animar-svg-con-ia',      'Animar SVG con IA',        '2026-12-26'],
    '/svg-to-gif':            ['svg-a-gif',              'SVG a GIF',                '2026-12-26'],
    '/svg-to-lottie':         ['svg-a-lottie',           'SVG a Lottie',             '2026-12-26'],
    '/free-svg-animator':     ['animar-svg-gratis',      'Animar SVG gratis',        '2026-12-26'],
    '/animated-svg-logo':     ['animar-logo',            'Animar un logo',           '2026-12-26'],
    '/svg-loading-animation': ['animacion-de-carga-svg', 'Animación de carga SVG',   '2026-12-26'],
    '/animate-svg-icon':      ['iconos-animados-svg',    'Iconos animados SVG',      '2026-12-26'],
    '/animated-svg-vs-lottie-vs-gif': ['svg-animado-lottie-o-gif', 'SVG animado, Lottie o GIF', '2026-12-26'],
    '/animate-figma-svg':     ['animar-svg-de-figma',    'Animar un diseño de Figma', '2026-12-26'],
    '/reframe-vs-svgator':    ['alternativa-a-svgator',  'Alternativa a SVGator',    '2026-12-26'],
  },
}

const ids = Object.keys(ENGLISH) as GuideId[]

const GUIDES = Object.fromEntries(LOCALE_IDS.map(locale => [locale, ids.flatMap((id): SitePage[] => {
  if (locale === 'en') return [{ id, path: id, label: ENGLISH[id][0], updated: ENGLISH[id][1] }]
  const page = TRANSLATED[locale][id]
  return page ? [{ id, path: `${homePath(locale)}/${page[0]}`, label: page[1], updated: page[2] }] : []
})])) as Record<Locale, SitePage[]>

export const guidePages = (locale: Locale) => GUIDES[locale]
export const LANDING_PAGES = GUIDES.en

export const findGuide = (locale: Locale, id: GuideId) => GUIDES[locale].find(page => page.id === id)
/** A guide in this language, or in English where it hasn't been written yet. */
export const guidePath = (locale: Locale, id: GuideId): string => findGuide(locale, id)?.path ?? id

/** The same guides, sorted for the menu and footer. */
const GROUPS = {
  animate: ['/animate-svg-with-ai', '/animated-svg-logo', '/animate-svg-icon', '/svg-loading-animation', '/animate-figma-svg', '/free-svg-animator'],
  export: ['/svg-to-gif', '/svg-to-lottie', '/animated-svg-vs-lottie-vs-gif', '/lottie-react'],
  compare: ['/reframe-vs-svgator', '/reframe-vs-lottie-creator', '/reframe-vs-jitter'],
} satisfies Record<string, GuideId[]>

export type GuideGroup = keyof typeof GROUPS

export const guideGroups = (locale: Locale): { id: GuideGroup; pages: SitePage[] }[] =>
  (Object.keys(GROUPS) as GuideGroup[]).map(id => ({ id, pages: GROUPS[id].flatMap(guide => findGuide(locale, guide) ?? []) }))

/** Where this page is in each language that has it. `null` is the homepage. */
export function versionsOf(id: GuideId | null): Partial<Record<Locale, string>> {
  return Object.fromEntries(LOCALE_IDS.flatMap(locale => {
    const path = id === null ? homePath(locale) : findGuide(locale, id)?.path
    return path ? [[locale, path]] : []
  }))
}

/** Pages that follow the visitor's light or dark choice before any script loads. */
export const THEMED_PATHS = [
  '/projects',
  ...LOCALE_IDS.flatMap(locale => [homePath(locale), editorPath(locale), ...GUIDES[locale].map(page => page.path)]),
]

export const LEGAL_PAGES = [
  { path: '/about',   updated: '2026-12-31' },
  { path: '/privacy', updated: '2026-12-26' },
  { path: '/terms',   updated: '2026-12-22' },
]

/** When each homepage's indexable content (metadata, intro) last changed. */
export const HOME_UPDATED: Record<Locale, string> = { en: '2026-12-31', es: '2026-12-31' }



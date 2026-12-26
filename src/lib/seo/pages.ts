/**
 * The site's indexable pages, in one place.
 *
 * Feeds the sitemap, the menu and the footer on every page, so a new landing page only needs adding
 * here to be linked and listed everywhere.
 *
 * `updated` is the date the page's content last changed. Bump it when the
 * copy changes, not on every deploy: a lastmod that moves with each build
 * teaches Google to ignore it.
 */
export type SitePage = { path: string; label: string; updated: string }

export const LANDING_PAGES: SitePage[] = [
  { path: '/animate-svg-with-ai',   label: 'Animate SVG with AI',   updated: '2026-12-26' },
  { path: '/svg-to-gif',            label: 'SVG to GIF',            updated: '2026-12-26' },
  { path: '/svg-to-lottie',         label: 'SVG to Lottie',         updated: '2026-12-26' },
  { path: '/free-svg-animator',     label: 'Free SVG animator',     updated: '2026-12-26' },
  { path: '/animated-svg-logo',     label: 'Animated SVG logo',     updated: '2026-12-26' },
  { path: '/svg-loading-animation', label: 'SVG loading animation', updated: '2026-12-26' },
  { path: '/animate-svg-icon',      label: 'Animate SVG icon',      updated: '2026-12-26' },
  { path: '/lottie-react',          label: 'Lottie in React',       updated: '2026-12-26' },
  { path: '/animated-svg-vs-lottie-vs-gif', label: 'Animated SVG vs Lottie vs GIF', updated: '2026-12-26' },
  { path: '/animate-figma-svg',     label: 'Animate a Figma design', updated: '2026-12-26' },
  { path: '/reframe-vs-svgator',        label: 'Reframe vs SVGator',        updated: '2026-12-26' },
  { path: '/reframe-vs-lottie-creator', label: 'Reframe vs Lottie Creator', updated: '2026-12-26' },
  { path: '/reframe-vs-jitter',         label: 'Reframe vs Jitter',         updated: '2026-12-26' },
]

/** Pages that follow the visitor's light or dark choice before any script loads. */
export const GUIDE_PATHS = LANDING_PAGES.map(page => page.path)

const guides = (...paths: string[]) => paths.map(path => LANDING_PAGES.find(page => page.path === path)!)

/** The same pages, sorted for the menu and footer. */
export const GUIDE_GROUPS: { name: string; pages: SitePage[] }[] = [
  { name: 'Animate', pages: guides('/animate-svg-with-ai', '/animated-svg-logo', '/animate-svg-icon', '/svg-loading-animation', '/animate-figma-svg', '/free-svg-animator') },
  { name: 'Export', pages: guides('/svg-to-gif', '/svg-to-lottie', '/animated-svg-vs-lottie-vs-gif', '/lottie-react') },
  { name: 'Compare', pages: guides('/reframe-vs-svgator', '/reframe-vs-lottie-creator', '/reframe-vs-jitter') },
]

export const LEGAL_PAGES: SitePage[] = [
  { path: '/privacy', label: 'Privacy Policy',   updated: '2026-12-26' },
  { path: '/terms',   label: 'Terms of Service', updated: '2026-12-22' },
]

/** When the homepage's indexable content (metadata, intro) last changed. */
export const HOME_UPDATED = '2026-12-26'

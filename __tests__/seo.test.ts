import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { LandingConfig } from '@/components/seo/Landing'
import { getCopy, getGuide } from '@/content'
import { FOLDER_LOCALES, LOCALE_IDS, type Locale } from '@/lib/i18n'
import { languageLinks } from '@/lib/seo/links'
import { guideGroups, guidePages, versionsOf, type SitePage } from '@/lib/seo/pages'
import { SAMPLES } from '@/lib/start/samples'
import { THEME_SCRIPT } from '@/lib/theme-script'

const root = join(__dirname, '..')
const llms = (locale: Locale) => readFileSync(join(root, 'public', locale === 'en' ? '' : locale, 'llms.txt'), 'utf8')
const load = (locale: Locale, { id }: SitePage): LandingConfig =>
  locale === 'en' ? require(join(root, 'src/app/(en)', id, 'content')).config : getGuide(locale, id)
const guides = LOCALE_IDS.flatMap(locale => guidePages(locale).map(page => [page.path, load(locale, page), page, locale] as const))

test.each(guidePages('en').map(page => page.path))('%s is a page, with its own social card', path => {
  expect(existsSync(join(root, 'src/app/(en)', path, 'page.tsx'))).toBe(true)
  expect(existsSync(join(root, 'src/app/(en)', path, 'opengraph-image.tsx'))).toBe(true)
})

describe.each(guides)('%s', (path, config, page, locale) => {
  test('has a title and description that search results can show', () => {
    expect(config.title).toMatch(/ \| Reframe$/)
    // The name may be cut off; the words before it may not.
    expect(config.title.replace(/ \| Reframe$/, '').length).toBeLessThanOrEqual(60)
    expect(config.description.length).toBeGreaterThanOrEqual(110)
    expect(config.description.length).toBeLessThanOrEqual(165)
  })

  test('answers at least four questions, each in a passage short enough to quote', () => {
    expect(config.faqs.length).toBeGreaterThanOrEqual(4)
    for (const [question, answer] of config.faqs) {
      expect(question).toMatch(/\?$/)
      if (locale === 'es') expect(question).toMatch(/^¿/)
      expect(answer.split(/\s+/).length).toBeLessThanOrEqual(95)
    }
  })

  test('shows a sample that exists', () => {
    expect(SAMPLES.map(sample => sample.id)).toContain(config.art.sample)
  })

  test('is linked from the menu, listed for AI assistants, and follows the theme', () => {
    expect(guideGroups(locale).filter(({ pages }) => pages.includes(page))).toHaveLength(1)
    expect(llms(locale)).toContain(`(https://reframeo.com${path})`)
    expect(THEME_SCRIPT).toContain(`"${path}"`)
  })

  test('has a date that is real and not in the future', () => {
    expect(new Date(page.updated).toISOString().slice(0, 10)).toBe(page.updated)
    expect(new Date(page.updated).getTime()).toBeLessThanOrEqual(Date.now())
  })
})

test('no two pages share a title, description or heading', () => {
  for (const key of ['title', 'description', 'h1'] as const) {
    expect(new Set(guides.map(([, config]) => config[key])).size).toBe(guides.length)
  }
})

describe('languages', () => {
  test('every version of a page links to all the others, itself included', () => {
    for (const { id } of guidePages('en')) {
      const links = languageLinks(id)
      expect(links['x-default']).toBe(links.en)
      for (const locale of LOCALE_IDS) {
        const page = guidePages(locale).find(page => page.id === id)
        expect(versionsOf(id)[locale]).toBe(page?.path)
      }
    }
    expect(Object.keys(languageLinks(null)).sort()).toEqual([...LOCALE_IDS, 'x-default'].sort())
  })

  test('addresses are unique and stay in their language folder', () => {
    const paths = LOCALE_IDS.flatMap(locale => guidePages(locale).map(page => page.path))
    expect(new Set(paths).size).toBe(paths.length)
    for (const locale of FOLDER_LOCALES) for (const { path } of guidePages(locale)) expect(path).toMatch(new RegExp(`^/${locale}/[a-z0-9-]+$`))
  })

  /** Names, formats and prices are the same everywhere. Anything longer has to be translated. */
  const strings = (value: unknown, at = ''): [string, string][] => typeof value === 'string'
    ? [[at, value]]
    : Object.entries(value as object).flatMap(([key, inner]) => strings(inner, `${at}.${key}`))

  test.each(FOLDER_LOCALES)('%s has no text left in English and keeps the blanks to fill in', locale => {
    const translated = new Map(strings(getCopy(locale)))
    for (const [at, text] of strings(getCopy('en'))) {
      const other = translated.get(at)
      if (/^\.faqs/.test(at)) continue
      expect([at, other]).not.toEqual([at, undefined])
      expect([at, other!.match(/\{\w+\}/g)]).toEqual([at, text.match(/\{\w+\}/g)])
      if (text.split(' ').length > 2) expect([at, other]).not.toEqual([at, text])
    }
    for (const page of guidePages(locale)) {
      const own = strings(getGuide(locale, page.id)).map(([, text]) => text)
      const english = new Set(strings(load('en', { ...page })).map(([, text]) => text))
      expect(own.filter(text => text.split(' ').length > 3 && !text.startsWith('http') && english.has(text))).toEqual([])
    }
  })

  test.each(FOLDER_LOCALES)('the %s homepage has a title and description that search results can show', locale => {
    const { title, description } = getCopy(locale).meta
    expect(title.length).toBeLessThanOrEqual(60)
    expect(description.length).toBeGreaterThanOrEqual(110)
    expect(description.length).toBeLessThanOrEqual(165)
  })
})

test('every table row fills its columns', () => {
  for (const [, { tables = [] }] of guides) {
    for (const { columns, rows } of tables) rows.forEach(row => expect(row).toHaveLength(columns.length))
  }
})

test('the IndexNow key file matches the script', () => {
  const key = /KEY = '([0-9a-f]{32})'/.exec(readFileSync(join(root, 'src/lib/seo/indexnow.mjs'), 'utf8'))![1]
  expect(readFileSync(join(root, `public/${key}.txt`), 'utf8').trim()).toBe(key)
})

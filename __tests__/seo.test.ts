import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { LandingConfig } from '@/components/seo/Landing'
import { GUIDE_GROUPS, LANDING_PAGES } from '@/lib/seo/pages'
import { SAMPLES } from '@/lib/start/samples'
import { THEME_SCRIPT } from '@/lib/theme-script'

const root = join(__dirname, '..')
const llms = readFileSync(join(root, 'public/llms.txt'), 'utf8')
const load = (path: string): LandingConfig => require(join(root, 'src/app', path, 'content')).config
const guides = LANDING_PAGES.map(page => [page.path, load(page.path), page] as const)

describe.each(guides)('%s', (path, config, page) => {
  test('is a page, with its own social card', () => {
    expect(config.path).toBe(path)
    expect(existsSync(join(root, 'src/app', path, 'page.tsx'))).toBe(true)
    expect(existsSync(join(root, 'src/app', path, 'opengraph-image.tsx'))).toBe(true)
  })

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
      expect(answer.split(/\s+/).length).toBeLessThanOrEqual(95)
    }
  })

  test('shows a sample that exists', () => {
    expect(SAMPLES.map(sample => sample.id)).toContain(config.art.sample)
  })

  test('is linked from the menu, listed for AI assistants, and follows the theme', () => {
    expect(GUIDE_GROUPS.filter(({ pages }) => pages.includes(page))).toHaveLength(1)
    expect(llms).toContain(`(https://reframeo.com${path})`)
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

test('every table row fills its columns', () => {
  for (const [, { tables = [] }] of guides) {
    for (const { columns, rows } of tables) rows.forEach(row => expect(row).toHaveLength(columns.length))
  }
})

test('the IndexNow key file matches the script', () => {
  const key = /KEY = '([0-9a-f]{32})'/.exec(readFileSync(join(root, 'src/lib/seo/indexnow.mjs'), 'utf8'))![1]
  expect(readFileSync(join(root, `public/${key}.txt`), 'utf8').trim()).toBe(key)
})

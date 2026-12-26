/**
 * Counts visits from search engines and AI assistants.
 *
 * They run no JavaScript, so page analytics never sees them. Knowing which
 * ones read which pages, and when, is the only early sign that a page can
 * turn up in their answers. The name is what the visitor claims to be, so
 * treat the counts as a trend, not proof.
 */
import type { NextFetchEvent, NextRequest } from 'next/server'

/** `answer` fetches a page to answer someone now, `index` builds a search index, `training` collects text for models. */
export type CrawlerKind = 'answer' | 'index' | 'training'

const CRAWLERS: [token: string, name: string, kind: CrawlerKind][] = [
  ['chatgpt-user',       'ChatGPT',          'answer'],
  ['perplexity-user',    'Perplexity',       'answer'],
  ['claude-user',        'Claude',           'answer'],
  ['mistralai-user',     'Mistral',          'answer'],
  ['duckassistbot',      'DuckAssist',       'answer'],
  ['oai-searchbot',      'ChatGPT search',   'index'],
  ['perplexitybot',      'Perplexity',       'index'],
  ['claude-searchbot',   'Claude search',    'index'],
  ['googlebot',          'Google',           'index'],
  ['bingbot',            'Bing',             'index'],
  ['duckduckbot',        'DuckDuckGo',       'index'],
  ['applebot',           'Apple',            'index'],
  ['gptbot',             'OpenAI',           'training'],
  ['claudebot',          'Anthropic',        'training'],
  ['meta-externalagent', 'Meta',             'training'],
  ['bytespider',         'ByteDance',        'training'],
  ['ccbot',              'Common Crawl',     'training'],
]

export function detectCrawler(userAgent: string | null): { name: string; kind: CrawlerKind } | null {
  const agent = userAgent?.toLowerCase()
  const found = agent && CRAWLERS.find(([token]) => agent.includes(token))
  return found ? { name: found[1], kind: found[2] } : null
}

/** Sends one event after the response, and only from the live site. Never slows or breaks a page. */
export function reportCrawler(request: NextRequest, event: NextFetchEvent) {
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY
  if (!key || process.env.VERCEL_ENV !== 'production' || request.method !== 'GET') return
  const { pathname } = request.nextUrl
  // Share links are private to whoever holds them.
  if (pathname.startsWith('/api/') || pathname.startsWith('/s/')) return
  const crawler = detectCrawler(request.headers.get('user-agent'))
  if (!crawler) return
  event.waitUntil(
    fetch(`${process.env.NEXT_PUBLIC_POSTHOG_HOST ?? 'https://us.i.posthog.com'}/i/v0/e/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: key,
        event: 'crawler_visit',
        distinct_id: `crawler:${crawler.name}`,
        properties: { crawler: crawler.name, crawler_kind: crawler.kind, path: pathname, $process_person_profile: false, $geoip_disable: true },
      }),
      signal: AbortSignal.timeout(3000),
    }).catch(() => {}),
  )
}

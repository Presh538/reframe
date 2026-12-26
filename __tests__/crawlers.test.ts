import { detectCrawler } from '@/lib/crawlers'

describe('detectCrawler', () => {
  it.each([
    ['Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot', 'ChatGPT', 'answer'],
    ['Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)', 'Perplexity', 'index'],
    ['Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)', 'Google', 'index'],
    ['Mozilla/5.0 (compatible; GPTBot/1.1; +https://openai.com/gptbot)', 'OpenAI', 'training'],
  ])('names %s', (agent, name, kind) => {
    expect(detectCrawler(agent)).toEqual({ name, kind })
  })

  it('leaves people alone', () => {
    expect(detectCrawler('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15')).toBeNull()
    expect(detectCrawler(null)).toBeNull()
  })
})

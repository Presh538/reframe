/**
 * Tells Bing and the other IndexNow search engines which pages to read again.
 * Google does not take part; it uses the sitemap.
 *
 * Run it after a release that changed page copy: node src/lib/seo/indexnow.mjs
 * It sends every address in the live sitemap. The key is public by design: the
 * engines read it at the address below to check that the site asked.
 */
const SITE = 'https://reframeo.com'
const KEY = 'bc1039f1ec3ddc14764f7729e47eb65b'
const keyLocation = `${SITE}/${KEY}.txt`

const keyFile = await fetch(keyLocation)
if (!keyFile.ok || (await keyFile.text()).trim() !== KEY) throw new Error(`${keyLocation} is not live yet. Release the site first.`)

const sitemap = await (await fetch(`${SITE}/sitemap.xml`)).text()
const urlList = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1])
if (!urlList.length) throw new Error('The sitemap has no pages.')

const response = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: new URL(SITE).host, key: KEY, keyLocation, urlList }),
})
if (!response.ok) throw new Error(`IndexNow answered ${response.status}: ${await response.text()}`)
console.log(`Sent ${urlList.length} pages.`)

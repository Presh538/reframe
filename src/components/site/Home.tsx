import { HomeSections } from '@/components/start/HomeSections'
import { StartPage } from '@/components/start/StartPage'
import { getCopy } from '@/content'
import type { Locale } from '@/lib/i18n'
import { homeJsonLd } from '@/lib/seo/site'

/** The homepage, in any language. */
export function Home({ locale }: { locale: Locale }) {
  const { start, samples, nav } = getCopy(locale)
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(homeJsonLd(locale)) }} />
      <StartPage locale={locale} copy={start} samples={samples} nav={nav}><HomeSections locale={locale} /></StartPage>
    </>
  )
}

import { getGuide } from '@/content'
import { FOLDER_LOCALES, homePath, isFolderLocale } from '@/lib/i18n'
import { guidePages } from '@/lib/seo/pages'

export type GuideParams = { params: Promise<{ lang: string; guide: string }> }

/** Every guide in every language folder. */
export const allGuides = () => FOLDER_LOCALES.flatMap(lang =>
  guidePages(lang).map(({ path }) => ({ lang: lang as string, guide: path.slice(homePath(lang).length + 1) })))

export async function readGuide({ params }: GuideParams) {
  const { lang, guide } = await params
  if (!isFolderLocale(lang)) return null
  const page = guidePages(lang).find(({ path }) => path === `${homePath(lang)}/${guide}`)
  return page ? { locale: lang, id: page.id, config: getGuide(lang, page.id) } : null
}

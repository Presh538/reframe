import { notFound } from 'next/navigation'
import { SiteRoot } from '@/components/site/SiteRoot'
import { FOLDER_LOCALES, isFolderLocale } from '@/lib/i18n'
import { siteMetadata, siteViewport } from '@/lib/seo/site'
import '../globals.css'

/** Only the languages listed in lib/i18n.ts exist. Any other address is a 404. */
export const dynamicParams = false
export const generateStaticParams = () => FOLDER_LOCALES.map(lang => ({ lang }))

export const viewport = siteViewport

export async function generateMetadata({ params }: LayoutProps<'/[lang]'>) {
  const { lang } = await params
  return isFolderLocale(lang) ? siteMetadata(lang) : {}
}

export default async function LanguageLayout({ params, children }: LayoutProps<'/[lang]'>) {
  const { lang } = await params
  if (!isFolderLocale(lang)) notFound()
  return <SiteRoot locale={lang}>{children}</SiteRoot>
}

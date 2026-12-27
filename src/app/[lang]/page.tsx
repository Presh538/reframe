import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Home } from '@/components/site/Home'
import { homePath, isFolderLocale } from '@/lib/i18n'
import { languageLinks, siteUrl } from '@/lib/seo/links'

export async function generateMetadata({ params }: PageProps<'/[lang]'>): Promise<Metadata> {
  const { lang } = await params
  return isFolderLocale(lang) ? { alternates: { canonical: siteUrl(homePath(lang)), languages: languageLinks(null) } } : {}
}

export default async function LanguageHome({ params }: PageProps<'/[lang]'>) {
  const { lang } = await params
  if (!isFolderLocale(lang)) notFound()
  return <Home locale={lang} />
}

import { notFound } from 'next/navigation'
import { renderLandingOg } from '@/components/seo/landing-og'
import { getCopy } from '@/content'
import { FOLDER_LOCALES, isFolderLocale } from '@/lib/i18n'

export const alt = 'Reframe'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
export const generateStaticParams = () => FOLDER_LOCALES.map(lang => ({ lang }))

export default async function Image({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params
  if (!isFolderLocale(lang)) notFound()
  return renderLandingOg({ h1: getCopy(lang).start.title, art: { sample: 'bloom', caption: '' } })
}

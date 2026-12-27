/**
 * The words of every language, for the server. Never import this from a client
 * component: it would send all languages to every visitor. Pass down the part it needs.
 */
import type { LandingConfig } from '@/components/seo/Landing'
import type { Locale } from '@/lib/i18n'
import type { GuideId } from '@/lib/seo/pages'
import { en, type SiteCopy } from './en'
import { es } from './es'
import { guides as esGuides } from './es/guides'

const COPY: Record<Locale, SiteCopy> = { en, es }

/** English guides live beside their routes, in src/app/(en). */
const GUIDES: Record<Exclude<Locale, 'en'>, Partial<Record<GuideId, LandingConfig>>> = { es: esGuides }

export const getCopy = (locale: Locale) => COPY[locale]
export const getGuide = (locale: Exclude<Locale, 'en'>, id: GuideId) => GUIDES[locale][id]!

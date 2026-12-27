/**
 * The site's languages.
 *
 * English lives at the root and keeps its addresses. Every other language has
 * its own folder (/es), its own words (src/content/<language>) and its own
 * page names, because people search in their own words, not in translations of ours.
 *
 * To add a language: add it here, add its folder in src/content, and list it in
 * src/content/index.ts and src/lib/seo/pages.ts. The types and the tests point out
 * whatever is still missing.
 */
export const LOCALES = {
  en: { name: 'English', home: '/', og: 'en_US', dates: 'en-GB', quotes: ['“', '”'] },
  es: { name: 'Español', home: '/es', og: 'es_ES', dates: 'es', quotes: ['«', '»'] },
} as const

export type Locale = keyof typeof LOCALES

export const LOCALE_IDS = Object.keys(LOCALES) as Locale[]
/** The languages that have a folder of their own. */
export const FOLDER_LOCALES = LOCALE_IDS.filter((locale): locale is Exclude<Locale, 'en'> => locale !== 'en')

export const isFolderLocale = (value: string): value is Exclude<Locale, 'en'> => (FOLDER_LOCALES as string[]).includes(value)

export const homePath = (locale: Locale) => LOCALES[locale].home

/** A section of the homepage, from any page. */
export const homeSection = (locale: Locale, id: string) => `${homePath(locale)}#${id}`

/**
 * The editor, inside the visitor's language folder. Languages have separate root
 * layouts, and moving between those reloads the page, which would lose a file
 * that was just dropped on the homepage.
 */
export const editorPath = (locale: Locale) => locale === 'en' ? '/editor' : `${homePath(locale)}/editor`

/** Puts values into copy such as “Open the {name} style”. Copy sent to the browser can't hold functions. */
export const fill = (text: string, values: Record<string, string>) => text.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? '')

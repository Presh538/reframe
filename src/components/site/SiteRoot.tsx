import { GeistMono } from 'geist/font/mono'
import { GeistSans } from 'geist/font/sans'
import { Analytics } from '@vercel/analytics/next'
import { SpeedInsights } from '@vercel/speed-insights/next'
import type { ReactNode } from 'react'
import { AuthProvider } from '@/components/providers/AuthProvider'
import { PostHogProvider } from '@/components/providers/PostHogProvider'
import { ToastProvider } from '@/components/ui/Toast'
import type { Locale } from '@/lib/i18n'
import { siteJsonLd } from '@/lib/seo/site'
import { THEME_SCRIPT } from '@/lib/theme-script'

/** The document around every page. Each language has a root layout of its own, so that <html lang> is right in the HTML itself. */
export function SiteRoot({ locale, children }: { locale: Locale; children: ReactNode }) {
  return (
    <html lang={locale} suppressHydrationWarning className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className={GeistSans.className}>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(siteJsonLd(locale)) }} />
        <AuthProvider>
          <PostHogProvider>
            <ToastProvider>{children}</ToastProvider>
          </PostHogProvider>
        </AuthProvider>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  )
}

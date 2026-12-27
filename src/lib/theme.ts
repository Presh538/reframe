'use client'

import { useLayoutEffect, useSyncExternalStore } from 'react'
import { THEMED_PATHS } from '@/lib/seo/pages'

export type AppTheme = 'light' | 'dark'

/** Also read by THEME_SCRIPT, before React loads. */
const KEY = 'rf-theme'
const listeners = new Set<() => void>()
/** Kept here too, for browsers that refuse storage. */
let chosen: AppTheme | null = null

function read(): AppTheme {
  if (chosen) return chosen
  try {
    return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export function setAppTheme(theme: AppTheme) {
  chosen = theme
  try { localStorage.setItem(KEY, theme) } catch { /* lasts until reload */ }
  listeners.forEach(notify => notify())
}

function subscribe(notify: () => void) {
  listeners.add(notify)
  return () => { listeners.delete(notify) }
}

/** The choice on its own, for controls inside a page that uses `useAppTheme`. */
export function useThemeChoice(): AppTheme {
  return useSyncExternalStore<AppTheme>(subscribe, read, () => 'light')
}

/**
 * Light or dark for the app, the homepage and the guides. The mark goes on
 * <html> while one of them is open and comes off when it closes, so the legal
 * pages keep their own look.
 */
export function useAppTheme(): AppTheme {
  const theme = useThemeChoice()
  useLayoutEffect(() => { document.documentElement.dataset.theme = theme }, [theme])
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = read()
    return () => {
      // The next page may be themed as well. Taking the mark off in between flashes
      // dark, and Safari keeps that colour behind its address bar.
      requestAnimationFrame(() => {
        if (!THEMED_PATHS.includes(location.pathname)) delete document.documentElement.dataset.theme
      })
    }
  }, [])
  return theme
}

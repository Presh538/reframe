'use client'

import { useEffect, useState, useSyncExternalStore, type RefObject } from 'react'

/**
 * Upright phones, and anything as narrow. A phone on its side is wide and short,
 * which suits the panels beside the artwork better than sheets over it.
 */
const PHONE = '(max-width: 559px), (max-width: 767px) and (orientation: portrait)'
/** A phone on its side. */
const SHORT = '(max-height: 480px)'
const TOUCH = '(pointer: coarse)'

function useMedia(query: string): boolean {
  return useSyncExternalStore(
    notify => {
      const media = window.matchMedia(query)
      media.addEventListener('change', notify)
      return () => media.removeEventListener('change', notify)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}

export const usePhone = () => useMedia(PHONE)
export const useShort = () => useMedia(SHORT)
export const useTouch = () => useMedia(TOUCH)

const TYPES = 'textarea, input:not([type="color"], [type="file"], [type="checkbox"], [type="radio"])'

/**
 * Keeps `frame` to the part of the window that can be seen, and says when an
 * on-screen keyboard has taken the rest. Browsers lay the keyboard over the
 * page, so whatever sits along the bottom would be behind it.
 */
export function useVisibleFrame(frame: RefObject<HTMLElement | null>): boolean {
  const [keyboard, setKeyboard] = useState(false)
  useEffect(() => {
    const view = window.visualViewport
    if (!view || !window.matchMedia(TOUCH).matches) return
    let width = 0
    let tallest = 0
    const fit = () => {
      // Pinching the page itself also makes the visible part smaller.
      if (view.scale > 1.02) return
      if (view.width !== width) { width = view.width; tallest = 0 }
      tallest = Math.max(tallest, view.height)
      frame.current?.style.setProperty('--app-h', `${view.height}px`)
      frame.current?.style.setProperty('--app-top', `${view.offsetTop}px`)
      setKeyboard(view.height < tallest * 0.8 && !!document.activeElement?.matches(TYPES))
    }
    fit()
    view.addEventListener('resize', fit)
    view.addEventListener('scroll', fit)
    return () => {
      view.removeEventListener('resize', fit)
      view.removeEventListener('scroll', fit)
    }
  }, [frame])
  return keyboard
}

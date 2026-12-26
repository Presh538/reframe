'use client'

import { useEffect } from 'react'
import { trackHomeAction, trackHomeSection } from '@/lib/analytics'

/**
 * Reports which sections are reached and what is pressed in them, from
 * `data-section` and `data-track` in the markup, so the sections themselves
 * can stay on the server.
 */
export function HomeTracking() {
  useEffect(() => {
    const seen = new Set<string>()
    // Reached means it crosses the middle of the window, not that its edge showed.
    const observer = new IntersectionObserver(entries => {
      for (const { isIntersecting, target } of entries) {
        const section = (target as HTMLElement).dataset.section!
        if (!isIntersecting || seen.has(section)) continue
        seen.add(section)
        trackHomeSection({ section })
      }
    }, { rootMargin: '-45% 0px -45% 0px' })
    document.querySelectorAll('[data-section]').forEach(section => observer.observe(section))

    const onClick = (event: MouseEvent) => {
      const action = event.target instanceof Element && event.target.closest<HTMLElement>('[data-track]')?.dataset.track
      if (action) trackHomeAction({ action })
    }
    // `toggle` does not bubble, so it is caught on the way down.
    const onToggle = ({ target }: Event) => {
      if (target instanceof HTMLDetailsElement && target.open && target.dataset.question) trackHomeAction({ action: `faq:${target.dataset.question}` })
    }
    document.addEventListener('click', onClick)
    document.addEventListener('toggle', onToggle, true)
    return () => {
      observer.disconnect()
      document.removeEventListener('click', onClick)
      document.removeEventListener('toggle', onToggle, true)
    }
  }, [])
  return null
}

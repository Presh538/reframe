'use client'

import { MoonIcon, SunIcon } from '@phosphor-icons/react/ssr'
import { Button } from '@/components/ui/Button'
import type { AppTheme } from '@/lib/theme'


/**
 * Compact theme switch in the header (Figma 102:765).
 * The icon shows the theme that pressing the button will activate.
 */
export function ThemeToggle({
  theme,
  onChange,
}: {
  theme: AppTheme
  onChange: (theme: AppTheme) => void
}) {
  const nextTheme: AppTheme = theme === 'dark' ? 'light' : 'dark'
  const label = `Switch to the ${nextTheme} theme`

  return (
    <Button variant="ghost" size="sm" iconOnly aria-label={label} title={label} onClick={() => onChange(nextTheme)}>
      {nextTheme === 'light' ? <SunIcon size={16} aria-hidden="true" /> : <MoonIcon size={16} aria-hidden="true" />}
    </Button>
  )
}

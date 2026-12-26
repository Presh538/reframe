const STEPS: [limit: number, seconds: number, unit: Intl.RelativeTimeFormatUnit][] = [
  [60 * 60, 60, 'minute'],
  [24 * 60 * 60, 60 * 60, 'hour'],
  [7 * 24 * 60 * 60, 24 * 60 * 60, 'day'],
]

/** "just now", "2 hours ago", and after a week the date. */
export function whenEdited(iso: string, now = Date.now()): string {
  const date = new Date(iso)
  const seconds = Math.max(0, (now - date.getTime()) / 1000)
  if (seconds < 60) return 'just now'
  for (const [limit, size, unit] of STEPS) {
    if (seconds < limit) return new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(-Math.floor(seconds / size), unit)
  }
  const sameYear = date.getFullYear() === new Date(now).getFullYear()
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) })
}

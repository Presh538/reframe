import { EASING_CSS, type EasingType } from '@/types'

type Points = [number, number, number, number]

/** The named CSS curves, as the CSS spec defines them. */
const KEYWORDS: Record<string, Points> = {
  'linear':      [0, 0, 1, 1],
  'ease':        [0.25, 0.1, 0.25, 1],
  'ease-in':     [0.42, 0, 1, 1],
  'ease-out':    [0, 0, 0.58, 1],
  'ease-in-out': [0.42, 0, 0.58, 1],
}

/** The two control points of an easing, read from the CSS the animation uses. */
export function easingPoints(id: EasingType): Points {
  const css = EASING_CSS[id]
  return KEYWORDS[css] ?? (css.match(/-?[\d.]+/g)!.map(Number) as Points)
}

/** The real curve as an SVG path. Progress 0 to 1 runs up from `y0` to `y1`. */
export function easingPath(id: EasingType, x0: number, y0: number, x1: number, y1: number): string {
  const [ax, ay, bx, by] = easingPoints(id)
  const at = (x: number, y: number) => `${+(x0 + x * (x1 - x0)).toFixed(2)},${+(y0 + y * (y1 - y0)).toFixed(2)}`
  return `M${at(0, 0)} C${at(ax, ay)} ${at(bx, by)} ${at(1, 1)}`
}

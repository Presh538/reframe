/**
 * Keeps artwork where it belongs while it moves.
 *
 * A CSS transform replaces an element's own `transform` attribute instead of
 * adding to it. Files from Figma and Illustrator place most shapes with that
 * attribute, so animating them threw them across the canvas and changed their
 * size. Each such element gets its own copy of the keyframes, with its place in
 * the drawing written in around the motion.
 */
import { animatedElements } from './animate'
import { parseKeyframes } from '@/lib/export/loop'

/** a b c d e f, as in matrix() */
export type Matrix = readonly [number, number, number, number, number, number]
const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0]

export const multiply = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
]

export const applyTo = (m: Matrix, x: number, y: number): [number, number] =>
  [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]

export function invert(m: Matrix): Matrix | null {
  const det = m[0] * m[3] - m[1] * m[2]
  if (!Number.isFinite(det) || Math.abs(det) < 1e-12) return null
  const [a, b, c, d] = [m[3] / det, -m[1] / det, -m[2] / det, m[0] / det]
  return [a, b, c, d, -(a * m[4] + c * m[5]), -(b * m[4] + d * m[5])]
}

const isIdentity = (m: Matrix) => m.every((n, i) => Math.abs(n - IDENTITY[i]) < 1e-6)
const linear = (m: Matrix): Matrix => [m[0], m[1], m[2], m[3], 0, 0]
const shift = (x: number, y: number): Matrix => [1, 0, 0, 1, x, y]
const css = (m: Matrix) => `matrix(${m.map(n => Number(n.toFixed(6))).join(', ')})`

/** The element's `transform` attribute alone, whatever is animating it. */
function ownMatrix(el: Element): Matrix {
  const list = (el as SVGGraphicsElement).transform?.baseVal
  let matrix = IDENTITY
  for (let i = 0; i < (list?.numberOfItems ?? 0); i++) {
    const { a, b, c, d, e, f } = list.getItem(i).matrix
    matrix = multiply(matrix, [a, b, c, d, e, f])
  }
  return matrix
}

/** From the coordinates an element is drawn in to the drawing's own. */
export function matrixToDrawing(el: Element, svg: SVGSVGElement): Matrix {
  let matrix = IDENTITY
  for (let at: Element | null = el; at && at !== svg; at = at.parentElement) matrix = multiply(ownMatrix(at), matrix)
  return matrix
}

/**
 * What goes before and after a frame's own transform. `origin` is the
 * transform-origin CSS will use. The motion then happens around the same point
 * and in the same direction as it would for a shape with no transforms at all.
 */
export function placeAround(own: Matrix, parent: Matrix, origin: [number, number], originInDrawing: boolean): { before: string; after: string } | null {
  const back = invert(parent)
  if (!back) return null
  const pivot = originInDrawing ? applyTo(back, ...origin) : applyTo(own, ...origin)
  const before = multiply(shift(pivot[0] - origin[0], pivot[1] - origin[1]), linear(back))
  const after = multiply(linear(parent), multiply(shift(-pivot[0], -pivot[1]), multiply(own, shift(...origin))))
  return { before: isIdentity(before) ? '' : css(before), after: isIdentity(after) ? '' : css(after) }
}

const TRANSFORM = /(^|[;\s])transform\s*:\s*([^;]+)/

/** Call once an animation has been put on the drawing. */
export function keepPlacement(svg: SVGSVGElement): void {
  const style = svg.querySelector<SVGStyleElement>('style[data-rf]')
  if (!style) return
  const keyframes = parseKeyframes(style.textContent ?? '')
  let added = ''

  animatedElements(svg).forEach((el, index) => {
    if (el === svg || !el.parentElement) return
    const frames = keyframes.get(el.style.animationName)
    if (!frames?.some(frame => TRANSFORM.test(frame.body))) return
    const computed = getComputedStyle(el)
    const [x, y] = computed.transformOrigin.split(' ').map(parseFloat)
    const fillBox = computed.transformBox === 'fill-box'
    let box = { x: 0, y: 0 }
    if (fillBox) {
      try { box = (el as SVGGraphicsElement).getBBox() } catch { return }
    } else {
      // "center" is counted from 0,0 even when the drawing starts elsewhere, as
      // it does with padding, so pin it to the point that was meant.
      box = svg.viewBox.baseVal
      el.style.transformOrigin = `${box.x + x}px ${box.y + y}px`
    }

    const own = ownMatrix(el)
    const parent = matrixToDrawing(el.parentElement, svg)
    if (isIdentity(own) && isIdentity(parent)) return
    const around = placeAround(own, parent, [box.x + x, box.y + y], !fillBox)
    if (!around || (!around.before && !around.after)) return

    const was = el.style.animationName
    const name = `${was}-at${index}`
    added += `@keyframes ${name} { ${frames.map(frame => `${frame.offset * 100}% { ${
      frame.body.replace(TRANSFORM, (_, lead: string, motion: string) =>
        `${lead}transform: ${[around.before, motion.trim() === 'none' ? '' : motion.trim(), around.after].filter(Boolean).join(' ') || 'none'}`)
    } }`).join(' ')} }\n`
    el.style.animationName = name
    el.setAttribute('data-rf-anim', (el.getAttribute('data-rf-anim') ?? '').replace(was, name))
  })

  if (added) style.textContent += `\n${added}`
}

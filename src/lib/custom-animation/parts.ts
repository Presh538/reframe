/** Finding, choosing and naming the parts of a drawing. */
import { markNodes } from './scene'

const VISUAL = new Set(['g', 'path', 'circle', 'rect', 'ellipse', 'line', 'polyline', 'polygon', 'text'])
const NODE = 'data-rf-node'

export interface Part { id: string; name: string }

const partsIn = (el: Element) => [...el.children].filter(child => VISUAL.has(child.tagName.toLowerCase()) && child.hasAttribute(NODE))

/** Steps past groups that only wrap everything else, which nobody means to choose. */
function rootOf(svg: SVGSVGElement): Element {
  let root: Element = svg
  for (;;) {
    const parts = partsIn(root)
    if (parts.length !== 1 || !partsIn(parts[0]).length) return root
    root = parts[0]
  }
}

const TAG_NAMES: Record<string, string> = { g: 'Group', path: 'Shape', circle: 'Circle', rect: 'Rectangle', ellipse: 'Ellipse', line: 'Line', polyline: 'Line', polygon: 'Shape', text: 'Text' }
/** Names drawing apps hand out by themselves. */
const GENERATED = /^(g|group|path|rect|rectangle|circle|ellipse|line|polygon|polyline|vector|shape|layer|frame|svg|text|clip|mask|use|cls|st|id|figma|surface|node|union|subtract)?[\s_-]*(\d+[\s_-]*)*$|^(?=.*\d)[\da-f]{6,}$/i

/** The name from the file when a person gave it one, else what it is and where it comes in the drawing. */
export function nameOf(el: Element): string {
  const given = (el.getAttribute('aria-label') || el.id)
    .replace(/_x([0-9A-F]{2})_/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim()
  if (given && !GENERATED.test(given)) return (given[0].toUpperCase() + given.slice(1)).slice(0, 32)
  const tag = el.tagName.toLowerCase()
  if (tag === 'text' && el.textContent?.trim()) return `“${el.textContent.trim().slice(0, 18)}”`
  const siblings = el.parentElement ? partsIn(el.parentElement).filter(s => TAG_NAMES[s.tagName.toLowerCase()] === TAG_NAMES[tag]) : []
  return siblings.length > 1 ? `${TAG_NAMES[tag]} ${siblings.indexOf(el) + 1}` : TAG_NAMES[tag] ?? 'Part'
}

const toPart = (el: Element): Part => ({ id: el.getAttribute(NODE)!, name: nameOf(el) })

export function findPart(svg: SVGSVGElement, id: string): SVGGraphicsElement | null {
  return svg.querySelector<SVGGraphicsElement>(`[${NODE}="${id}"]`)
}

/** The parts someone would point at first. */
export function topParts(svg: SVGSVGElement): Part[] {
  markNodes(svg)
  return partsIn(rootOf(svg)).map(toPart)
}

/**
 * The part under a click: the outermost one first. `inside` is a part already
 * chosen; a second click goes one level into it.
 */
export function partAt(svg: SVGSVGElement, target: Element, inside?: string): Part | null {
  markNodes(svg)
  const chain: Element[] = []
  const root = rootOf(svg)
  for (let el: Element | null = target; el && el !== root && el !== svg; el = el.parentElement) {
    if (VISUAL.has(el.tagName.toLowerCase()) && el.hasAttribute(NODE)) chain.unshift(el)
  }
  if (!chain.length) return null
  const level = inside ? chain.findIndex(el => el.getAttribute(NODE) === inside) : -1
  return toPart(chain[Math.min(level + 1, chain.length - 1)])
}

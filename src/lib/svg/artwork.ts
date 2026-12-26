/**
 * Colours, background and padding for the artwork.
 *
 * The uploaded file is never rewritten: these are settings laid over the
 * drawing on screen, which every export reads from. That keeps undo cheap, and
 * keeps the artwork's id, which a Project Pass belongs to.
 */
import DOMPurify from 'dompurify'
import type { ArtworkSettings } from '@/types'
import { normalizeSvgElement } from './sanitize'

const SVG_NS = 'http://www.w3.org/2000/svg'
const SHAPES = 'path,rect,circle,ellipse,line,polyline,polygon,text,tspan'

type PaintProperty = 'fill' | 'stroke' | 'stop-color'

/** One place in the drawing where a colour is used, and how to put it back. */
export interface Paint {
  el: SVGElement
  property: PaintProperty
  /** The colour in the file, as #rrggbb. */
  color: string
  alpha: number
  attribute: string | null
  inline: string
  priority: string
  /** Whether the attribute decides the colour, and not a style rule. */
  byAttribute: boolean
}

/** Reads `#abc`, `abcdef` and the like, as people paste them. Null when it is not a colour. */
export function parseHex(text: string): string | null {
  const digits = text.trim().replace(/^#/, '').toLowerCase()
  if (/^[0-9a-f]{6}$/.test(digits)) return `#${digits}`
  if (/^[0-9a-f]{3}$/.test(digits)) return `#${[...digits].map(d => d + d).join('')}`
  return null
}

/** Browsers report a plain colour as rgb() or rgba(). Gradients, `none` and invisible paint give null. */
export function parseRgb(value: string): { color: string; alpha: number } | null {
  const match = value.match(/^rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\s*\)$/)
  if (!match) return null
  const alpha = match[4] === undefined ? 1 : Number(match[4])
  if (alpha === 0) return null
  return { color: `#${match.slice(1, 4).map(n => Number(n).toString(16).padStart(2, '0')).join('')}`, alpha }
}

const withAlpha = (color: string, alpha: number) => alpha === 1
  ? color
  : `rgba(${[1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)).join(', ')}, ${alpha})`

/**
 * Finds every colour in a drawing that is in the page and not animated or
 * repainted yet. Whatever holds the drawing should have black text: that is what
 * `currentColor` gives in a file on its own.
 */
export function readPaints(svg: SVGSVGElement): Paint[] {
  const paints: Paint[] = []
  for (const el of svg.querySelectorAll<SVGElement>(`${SHAPES},stop`)) {
    const tag = el.tagName.toLowerCase()
    // Stencils and spare parts are never seen, except as a pattern or an arrowhead.
    const hidden = el.closest('clipPath, mask, defs, symbol')
    if (hidden && tag !== 'stop' && !el.closest('pattern, marker')) continue
    const properties: PaintProperty[] = tag === 'stop' ? ['stop-color'] : tag === 'line' ? ['stroke'] : ['fill', 'stroke']
    const style = getComputedStyle(el)
    for (const property of properties) {
      const paint = parseRgb(style.getPropertyValue(property))
      if (!paint) continue
      paints.push({
        el, property, ...paint,
        attribute: el.getAttribute(property),
        inline: el.style.getPropertyValue(property),
        priority: el.style.getPropertyPriority(property),
        byAttribute: el.hasAttribute(property) && !el.style.getPropertyValue(property),
      })
    }
  }

  // A rule in the file's own <style> beats an attribute. Try them all at once,
  // so a drawing with thousands of shapes is only measured once.
  if (svg.querySelector('style')) {
    const candidates = paints.filter(paint => paint.byAttribute)
    candidates.forEach(({ el, property }) => el.setAttribute(property, '#010203'))
    candidates.forEach(paint => {
      paint.byAttribute = getComputedStyle(paint.el).getPropertyValue(paint.property) === 'rgb(1, 2, 3)'
    })
    candidates.forEach(({ el, property, attribute }) => el.setAttribute(property, attribute!))
  }
  return paints
}

/** The different colours, most used first. */
export function listColors(paints: Pick<Paint, 'color'>[]): string[] {
  const uses = new Map<string, number>()
  for (const { color } of paints) uses.set(color, (uses.get(color) ?? 0) + 1)
  return [...uses].sort((a, b) => b[1] - a[1]).map(([color]) => color)
}

/** Shows `colors` (from the file's colour to the chosen one) and restores the rest. Clear the animation first. */
export function paintArtwork(paints: Paint[], colors: ArtworkSettings['colors']): void {
  for (const { el, property, color, alpha, attribute, inline, priority, byAttribute } of paints) {
    const chosen = colors[color]
    if (byAttribute) {
      // Some presets trace a shape in the colour its attribute gives.
      el.setAttribute(property, chosen ? withAlpha(chosen, alpha) : attribute!)
    } else if (chosen) {
      el.style.setProperty(property, withAlpha(chosen, alpha), 'important')
    } else if (inline) {
      el.style.setProperty(property, inline, priority)
    } else {
      el.style.removeProperty(property)
    }
  }
}

// ── Frame ─────────────────────────────────────────────────────

export interface Frame { x: number; y: number; width: number; height: number }

/** Adds `padding` percent of the longer side all round. Lands on whole units, which video and Lottie need. */
export function padFrame({ x, y, width, height }: Frame, padding: number): Frame {
  const longer = Math.max(width, height)
  const raw = longer * padding / 100
  // Half a unit on each side of a small icon is still a whole unit in all.
  const space = longer >= 100 ? Math.round(raw) : Math.round(raw * 2) / 2
  return { x: x - space, y: y - space, width: width + space * 2, height: height + space * 2 }
}

export function readFrame(svg: SVGSVGElement): Frame {
  const { x, y, width, height } = svg.viewBox.baseVal
  return { x, y, width, height }
}

export function setFrame(svg: SVGSVGElement, { x, y, width, height }: Frame): void {
  svg.setAttribute('viewBox', `${x} ${y} ${width} ${height}`)
  svg.style.aspectRatio = `${width}/${height}`
}

// ── Background ────────────────────────────────────────────────

const ROOT_MOTION = ['animation', 'opacity', 'transform', 'transform-origin', 'filter', 'clip-path']

/**
 * Puts the background inside a copy of the drawing, for files and links that
 * have nothing behind them. The editor shows it behind the drawing instead.
 */
export function addBackground(svg: SVGSVGElement, color: string | null): void {
  if (!color) return
  const frame = readFrame(svg)
  const rect = document.createElementNS(SVG_NS, 'rect')

  if (svg.hasAttribute('data-rf-anim')) {
    // The whole drawing moves, and the background must not move with it. Hand
    // the motion to a group. Browsers disagree on where a group turns when the
    // frame does not start at zero, so it starts at zero.
    const moving = document.createElementNS(SVG_NS, 'g')
    const placed = document.createElementNS(SVG_NS, 'g')
    placed.setAttribute('transform', `translate(${-frame.x} ${-frame.y})`)
    while (svg.firstChild) placed.append(svg.firstChild)
    moving.append(placed)
    svg.append(moving)
    for (const property of ROOT_MOTION) {
      moving.style.setProperty(property, svg.style.getPropertyValue(property))
      svg.style.removeProperty(property)
    }
    moving.style.setProperty('transform-box', 'view-box')
    if (!moving.style.transformOrigin) moving.style.transformOrigin = '50% 50%'
    for (const name of ['data-rf-anim', 'data-rf-delay']) {
      moving.setAttribute(name, svg.getAttribute(name) ?? '')
      svg.removeAttribute(name)
    }
    frame.x = 0
    frame.y = 0
    svg.setAttribute('viewBox', `0 0 ${frame.width} ${frame.height}`)
  }

  for (const [name, value] of Object.entries(frame)) rect.setAttribute(name, String(value))
  // Inline, so a `rect` rule in the file's own styles cannot change it.
  rect.setAttribute('style', `fill:${color};stroke:none`)
  svg.insertBefore(rect, svg.firstChild)
}

/** The artwork as a file with the chosen colours in it, for drawing it as a still image. */
export function recolorSource(source: string, colors: ArtworkSettings['colors']): string {
  if (!Object.keys(colors).length) return source
  const host = document.createElement('div')
  host.hidden = true
  host.style.color = '#000000'
  document.body.append(host)
  try {
    // Its ids and class names must not reach the drawing on screen.
    const root = host.attachShadow({ mode: 'open' })
    root.innerHTML = DOMPurify.sanitize(source, {
      USE_PROFILES: { svg: true, svgFilters: true },
      ADD_TAGS: ['style'],
      FORBID_TAGS: ['script', 'foreignObject', 'iframe', 'embed', 'object'],
    })
    const svg = root.querySelector('svg')
    if (!svg) return source
    normalizeSvgElement(svg)
    paintArtwork(readPaints(svg), colors)
    return new XMLSerializer().serializeToString(svg)
  } finally {
    host.remove()
  }
}

import { parseRgb } from '@/lib/svg/artwork'
import { applyTo, matrixToDrawing } from '@/lib/svg/placement'
import type { SceneManifest, SceneNode } from './schema'

const VISUAL_SELECTOR = 'g,path,circle,rect,ellipse,line,polyline,polygon,text'
const MAX_NODES = 120

/** Marks the parts of the drawing that can be animated on their own, in document order. */
export function markNodes(svgEl: SVGSVGElement): SVGGraphicsElement[] {
  const all = Array.from(svgEl.querySelectorAll<SVGGraphicsElement>(VISUAL_SELECTOR))
    .filter(el => !el.closest('defs,clipPath,mask,pattern,marker,symbol'))
    .slice(0, MAX_NODES)
  all.forEach((el, index) => el.setAttribute('data-rf-node', `rf-node-${index + 1}`))
  return all
}

/** The part's place in the drawing's own coordinates, wherever its motion has taken it. */
function boxInDrawing(el: SVGGraphicsElement, svgEl: SVGSVGElement) {
  try {
    const { x, y, width, height } = el.getBBox()
    const matrix = matrixToDrawing(el, svgEl)
    const corners = [[x, y], [x + width, y], [x, y + height], [x + width, y + height]].map(([cx, cy]) => applyTo(matrix, cx, cy))
    const [xs, ys] = [corners.map(c => c[0]), corners.map(c => c[1])]
    const round = (n: number) => Number(n.toFixed(2))
    const box = { x: round(Math.min(...xs)), y: round(Math.min(...ys)), width: round(Math.max(...xs) - Math.min(...xs)), height: round(Math.max(...ys) - Math.min(...ys)) }
    if (Object.values(box).every(Number.isFinite)) return box
  } catch { /* detached or not drawn */ }
  return { x: 0, y: 0, width: 0, height: 0 }
}

/**
 * Assigns stable, local IDs to meaningful SVG nodes and returns a compact
 * geometry manifest suitable for structured AI reasoning. The IDs live on the
 * live SVG only; no path data or rendered text content is sent to the model.
 */
export function buildSceneManifest(svgEl: SVGSVGElement): SceneManifest {
  const all = markNodes(svgEl)
  const included = new Set<Element>(all)
  const idByElement = new Map<Element, string>()
  all.forEach((el, index) => {
    const id = `rf-node-${index + 1}`
    idByElement.set(el, id)
  })

  const viewBox = svgEl.viewBox.baseVal
  const width = viewBox?.width || svgEl.width.baseVal.value || 400
  const height = viewBox?.height || svgEl.height.baseVal.value || 400

  const nodes: SceneNode[] = all.map((el, index) => {
    let parent: Element | null = el.parentElement
    while (parent && !included.has(parent)) parent = parent.parentElement

    // Class names from the file's own styles get a random prefix on upload.
    const classes = (el.getAttribute('class') ?? '').replace(/\brf[a-z0-9]{1,6}-/g, '')
    const authoredLabel = [el.id, classes, el.getAttribute('aria-label')]
      .filter(Boolean)
      .join(' ')
      .replace(/[^a-zA-Z0-9 _-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 120)

    let depth = 0
    let cursor: Element | null = el.parentElement
    while (cursor && cursor !== svgEl && depth < 16) { depth++; cursor = cursor.parentElement }

    const tag = el.tagName.toLowerCase() as SceneNode['tag']
    const style = tag === 'g' ? null : getComputedStyle(el)
    const fill = style && tag !== 'line' ? parseRgb(style.fill)?.color : undefined
    const stroke = style ? parseRgb(style.stroke)?.color : undefined

    return {
      id: idByElement.get(el) ?? `rf-node-${index + 1}`,
      tag,
      parentId: parent ? (idByElement.get(parent) ?? null) : null,
      label: authoredLabel,
      depth,
      childCount: Math.min(el.querySelectorAll(VISUAL_SELECTOR).length, 500),
      bbox: boxInDrawing(el, svgEl),
      ...(fill && { fill }),
      ...(stroke && { stroke }),
    }
  })

  return { width, height, nodes }
}

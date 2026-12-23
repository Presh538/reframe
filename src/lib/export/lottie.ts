/**
 * Lottie JSON Exporter
 *
 * Pass 1, geometry: walk the drawing in paint order and turn every visible
 * shape into Lottie bezier paths, with static transforms baked into the points.
 * Neighbouring shapes that move together share a layer. Shapes that never move
 * get layers too, otherwise they would be missing from the file.
 *
 * Pass 2, motion: step the live CSS animation at 30 fps and read each animated
 * element's opacity and transform, combined with those of its parents and
 * measured around its own transform-origin.
 *
 * Lottie draws the first layer, and the first item in a group, on top. SVG does
 * the opposite, so both lists are written in reverse.
 */

import { stepToTime, restorePlayback, computeSequenceDuration, computeCycleDuration } from '@/lib/svg/animate'
import type { Preset, AnimParams } from '@/types'
import { triggerDownload } from './css'

/**
 * Presets whose signature effect lives in a property this exporter does not
 * sample (stroke-dashoffset, clip-path, filter, fill/colour, skew). Their Lottie
 * file keeps any opacity/transform motion but loses the effect itself, so the
 * export dialog warns before the user downloads one.
 */
export const LOTTIE_LOSSY_PRESETS: ReadonlySet<string> = new Set([
  'path-in', 'draw-on', 'checkmark-draw', 'typewriter', 'cascade',  // stroke drawing
  'loading-spin',                                                   // rotates, but the dash arc is lost
  'fill-reveal', 'liquid-morph',                                    // clip / shape
  'glow-pulse', 'blur-rise', 'fade-blur',                           // filter
  'color-pop', 'hue-sweep',                                         // colour
  'skew-reveal', 'wave-path',                                       // skew
])

// ── Types ─────────────────────────────────────────────────────

export interface LottieDocument {
  v:      string
  nm:     string
  fr:     number
  ip:     number
  op:     number
  w:      number
  h:      number
  ddd:    number
  assets: unknown[]
  layers: LottieLayer[]
  meta:   Record<string, unknown>
}

interface LottieLayer {
  ddd:    number
  ind:    number
  ty:     number
  nm:     string
  sr:     number
  ks:     Record<string, unknown>
  shapes: unknown[]
  ao:     number
  ip:     number
  op:     number
  st:     number
  bm:     number
}

type Pt = [number, number]

interface LottieBezier {
  v: Pt[]   // vertices
  i: Pt[]   // in-tangents  (relative to vertex)
  o: Pt[]   // out-tangents (relative to vertex)
  c: boolean
}

// ── Config ────────────────────────────────────────────────────

const LOTTIE_VERSION = '5.7.4'
const FRAME_RATE     = 30

// ── SVG path → Lottie bezier ──────────────────────────────────

/**
 * Converts an SVG arc segment to one or more cubic bezier curves.
 * Based on the algorithm in the SVG spec (Appendix B.2).
 */
function arcToCubics(
  x1: number, y1: number, x2: number, y2: number,
  rx: number, ry: number, phi: number,
  largeArc: boolean, sweep: boolean,
): Array<[number,number,number,number,number,number]> {
  if (rx === 0 || ry === 0) return [[x1, y1, x2, y2, x2, y2]]

  const cosPhi = Math.cos(phi), sinPhi = Math.sin(phi)
  const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2
  const x1p =  cosPhi * dx + sinPhi * dy
  const y1p = -sinPhi * dx + cosPhi * dy
  let rxSq = rx * rx, rySq = ry * ry
  const x1pSq = x1p * x1p, y1pSq = y1p * y1p

  const lam = x1pSq / rxSq + y1pSq / rySq
  if (lam > 1) {
    const sq = Math.sqrt(lam)
    rx *= sq; ry *= sq; rxSq = rx * rx; rySq = ry * ry
  }

  let sq = Math.max(0, (rxSq*rySq - rxSq*y1pSq - rySq*x1pSq) / (rxSq*y1pSq + rySq*x1pSq))
  sq = Math.sqrt(sq) * (largeArc === sweep ? -1 : 1)

  const cxp =  sq * rx * y1p / ry
  const cyp = -sq * ry * x1p / rx
  const cx  = cosPhi*cxp - sinPhi*cyp + (x1+x2)/2
  const cy  = sinPhi*cxp + cosPhi*cyp + (y1+y2)/2

  const ang = (ux: number, uy: number, vx: number, vy: number) => {
    const n  = Math.sqrt(ux*ux+uy*uy) * Math.sqrt(vx*vx+vy*vy)
    const c  = Math.max(-1, Math.min(1, (ux*vx+uy*vy) / n))
    return (ux*vy - uy*vx < 0 ? -1 : 1) * Math.acos(c)
  }

  const ux = (x1p-cxp)/rx, uy = (y1p-cyp)/ry
  const vx = (-x1p-cxp)/rx, vy = (-y1p-cyp)/ry
  let theta1 = ang(1,0,ux,uy)
  let dtheta  = ang(ux,uy,vx,vy)
  if (!sweep && dtheta > 0) dtheta -= 2*Math.PI
  if ( sweep && dtheta < 0) dtheta += 2*Math.PI

  const segs = Math.ceil(Math.abs(dtheta) / (Math.PI/2))
  const dt   = dtheta / segs
  const out: Array<[number,number,number,number,number,number]> = []
  let px = x1, py = y1, t = theta1

  for (let s = 0; s < segs; s++) {
    const t2   = t + dt
    const alpha = Math.sin(dt) * (Math.sqrt(4 + 3*Math.tan(dt/2)**2) - 1) / 3
    const c1 = Math.cos(t),  s1 = Math.sin(t)
    const c2 = Math.cos(t2), s2 = Math.sin(t2)
    const dx1 = -(cosPhi*rx*s1 + sinPhi*ry*c1)
    const dy1 = -(sinPhi*rx*s1 - cosPhi*ry*c1)
    const dx2 = -(cosPhi*rx*s2 + sinPhi*ry*c2)
    const dy2 = -(sinPhi*rx*s2 - cosPhi*ry*c2)
    const ex  = cx + cosPhi*rx*c2 - sinPhi*ry*s2
    const ey  = cy + sinPhi*rx*c2 + cosPhi*ry*s2
    out.push([px+alpha*dx1, py+alpha*dy1, ex-alpha*dx2, ey-alpha*dy2, ex, ey])
    px = ex; py = ey; t = t2
  }
  return out
}

const PATH_ARGS: Record<string, number> = { M:2, L:2, H:1, V:1, C:6, S:4, Q:4, T:2, A:7, Z:0 }

/**
 * Splits path data into tokens with every command written out. Minified paths
 * leave repeated commands implicit and run arc flags into the next number
 * ("a4 4 0 018 0"), so numbers cannot be read without knowing the command.
 */
export function tokenizePath(d: string): string[] {
  const out: string[] = []
  for (const [, command, args] of d.matchAll(/([MmLlHhVvCcSsQqTtAaZz])([^MmLlHhVvCcSsQqTtAaZz]*)/g)) {
    const size = PATH_ARGS[command.toUpperCase()]
    if (size === 0) { out.push(command); continue }
    let rest = args
    let current = command
    for (;;) {
      const values: string[] = []
      while (values.length < size) {
        const isFlag = size === 7 && (values.length === 3 || values.length === 4)
        const match = rest.match(isFlag ? /^[\s,]*([01])/ : /^[\s,]*([-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)/)
        if (!match) break
        values.push(match[1])
        rest = rest.slice(match[0].length)
      }
      if (values.length < size) break
      out.push(current, ...values)
      // Extra pairs after a move are lines.
      if (current === 'M') current = 'L'
      else if (current === 'm') current = 'l'
    }
  }
  return out
}

/**
 * Parses an SVG path `d` attribute into Lottie bezier sub-paths.
 * Handles M L H V C S Q T A Z (upper and lower case).
 */
export function svgDToLottieBeziers(d: string): LottieBezier[] {
  const subpaths: LottieBezier[] = []
  let cur: LottieBezier = { v: [], i: [], o: [], c: false }
  let x = 0, y = 0, startX = 0, startY = 0
  let lastCpX = 0, lastCpY = 0, lastCmd = ''

  const tokens = tokenizePath(d)
  let idx = 0
  const n = () => parseFloat(tokens[idx++] ?? '0')

  while (idx < tokens.length) {
    const cmd = tokens[idx++]
    if (!cmd) continue
    const rel = cmd === cmd.toLowerCase() && !/^[zZ]$/.test(cmd)
    const ax  = (v: number) => rel ? x + v : v
    const ay  = (v: number) => rel ? y + v : v

    const push = (vx: number, vy: number, ix: number, iy: number, prevOx: number, prevOy: number) => {
      const last = cur.v.length - 1
      if (last >= 0) { cur.o[last] = [prevOx - x, prevOy - y] }
      cur.v.push([vx, vy])
      cur.i.push([ix - vx, iy - vy])
      cur.o.push([0, 0])
      x = vx; y = vy
    }

    const C = cmd.toUpperCase()

    // After Z, drawing can carry on from the start point without a new move.
    if (cur.c && C !== 'M' && C !== 'Z') {
      subpaths.push(cur)
      cur = { v: [[x, y]], i: [[0, 0]], o: [[0, 0]], c: false }
    }

    if (C === 'M') {
      if (cur.v.length > 0) { subpaths.push(cur); cur = { v: [], i: [], o: [], c: false } }
      x = ax(n()); y = ay(n()); startX = x; startY = y
      cur.v.push([x, y]); cur.i.push([0,0]); cur.o.push([0,0])
    } else if (C === 'L') {
      const nx = ax(n()), ny = ay(n())
      cur.v.push([nx, ny]); cur.i.push([0,0])
      if (cur.o.length < cur.v.length) cur.o.push([0,0])
      else cur.o[cur.o.length-1] = [0,0]
      x = nx; y = ny
    } else if (C === 'H') {
      const nx = ax(n())
      cur.v.push([nx, y]); cur.i.push([0,0]); cur.o.push([0,0]); x = nx
    } else if (C === 'V') {
      const ny = ay(n())
      cur.v.push([x, ny]); cur.i.push([0,0]); cur.o.push([0,0]); y = ny
    } else if (C === 'C') {
      const cp1x = ax(n()), cp1y = ay(n())
      const cp2x = ax(n()), cp2y = ay(n())
      const nx = ax(n()), ny = ay(n())
      push(nx, ny, cp2x, cp2y, cp1x, cp1y)
      lastCpX = cp2x; lastCpY = cp2y
    } else if (C === 'S') {
      const cp1x = (lastCmd==='C'||lastCmd==='S') ? 2*x-lastCpX : x
      const cp1y = (lastCmd==='C'||lastCmd==='S') ? 2*y-lastCpY : y
      const cp2x = ax(n()), cp2y = ay(n())
      const nx = ax(n()), ny = ay(n())
      push(nx, ny, cp2x, cp2y, cp1x, cp1y)
      lastCpX = cp2x; lastCpY = cp2y
    } else if (C === 'Q') {
      const qx = ax(n()), qy = ay(n())
      const nx = ax(n()), ny = ay(n())
      push(nx, ny, nx + 2/3*(qx-nx), ny + 2/3*(qy-ny), x + 2/3*(qx-x), y + 2/3*(qy-y))
      lastCpX = qx; lastCpY = qy
    } else if (C === 'T') {
      const qx = (lastCmd==='Q'||lastCmd==='T') ? 2*x-lastCpX : x
      const qy = (lastCmd==='Q'||lastCmd==='T') ? 2*y-lastCpY : y
      const nx = ax(n()), ny = ay(n())
      push(nx, ny, nx + 2/3*(qx-nx), ny + 2/3*(qy-ny), x + 2/3*(qx-x), y + 2/3*(qy-y))
      lastCpX = qx; lastCpY = qy
    } else if (C === 'A') {
      const rx = Math.abs(n()), ry = Math.abs(n())
      const phi = n() * Math.PI / 180
      const la = !!n(), sw = !!n()
      const nx = ax(n()), ny = ay(n())
      const arcs = arcToCubics(x, y, nx, ny, rx, ry, phi, la, sw)
      for (const [cp1x,cp1y,cp2x,cp2y,ex,ey] of arcs) {
        push(ex, ey, cp2x, cp2y, cp1x, cp1y)
        lastCpX = cp2x; lastCpY = cp2y
      }
    } else if (C === 'Z') {
      cur.c = true; x = startX; y = startY
    }

    if (!/^[Mm]$/.test(cmd)) lastCmd = C
  }

  if (cur.v.length >= 2) subpaths.push(cur)
  return subpaths
}

// ── Shape element → path d ────────────────────────────────────

function shapeToD(el: SVGElement): string | null {
  const tag = el.tagName.toLowerCase()
  if (tag === 'path') return el.getAttribute('d')

  const g = (a: string) => parseFloat(el.getAttribute(a) ?? '0')

  if (tag === 'rect') {
    const x = g('x'), y = g('y'), w = g('width'), h = g('height')
    const rx = Math.min(g('rx') || g('ry'), w/2)
    const ry = Math.min(g('ry') || g('rx'), h/2)
    if (rx === 0) return `M${x},${y} H${x+w} V${y+h} H${x} Z`
    const k = 0.5523 // cubic bezier approx for quarter-circle
    return [
      `M${x+rx},${y}`,
      `H${x+w-rx} C${x+w-rx+rx*k},${y} ${x+w},${y+ry-ry*k} ${x+w},${y+ry}`,
      `V${y+h-ry} C${x+w},${y+h-ry+ry*k} ${x+w-rx+rx*k},${y+h} ${x+w-rx},${y+h}`,
      `H${x+rx} C${x+rx-rx*k},${y+h} ${x},${y+h-ry+ry*k} ${x},${y+h-ry}`,
      `V${y+ry} C${x},${y+ry-ry*k} ${x+rx-rx*k},${y} ${x+rx},${y} Z`,
    ].join(' ')
  }
  if (tag === 'circle') {
    const cx = g('cx'), cy = g('cy'), r = g('r'), k = r * 0.5523
    return `M${cx},${cy-r} C${cx+k},${cy-r} ${cx+r},${cy-k} ${cx+r},${cy} C${cx+r},${cy+k} ${cx+k},${cy+r} ${cx},${cy+r} C${cx-k},${cy+r} ${cx-r},${cy+k} ${cx-r},${cy} C${cx-r},${cy-k} ${cx-k},${cy-r} ${cx},${cy-r} Z`
  }
  if (tag === 'ellipse') {
    const cx = g('cx'), cy = g('cy'), rx = g('rx'), ry = g('ry')
    const kx = rx * 0.5523, ky = ry * 0.5523
    return `M${cx},${cy-ry} C${cx+kx},${cy-ry} ${cx+rx},${cy-ky} ${cx+rx},${cy} C${cx+rx},${cy+ky} ${cx+kx},${cy+ry} ${cx},${cy+ry} C${cx-kx},${cy+ry} ${cx-rx},${cy+ky} ${cx-rx},${cy} C${cx-rx},${cy-ky} ${cx-kx},${cy-ry} ${cx},${cy-ry} Z`
  }
  if (tag === 'line') {
    return `M${g('x1')},${g('y1')} L${g('x2')},${g('y2')}`
  }
  if (tag === 'polyline' || tag === 'polygon') {
    const pts = (el.getAttribute('points') ?? '').trim().split(/[\s,]+/)
    if (pts.length < 2) return null
    let d = `M${pts[0]},${pts[1]}`
    for (let i = 2; i < pts.length - 1; i += 2) d += ` L${pts[i]},${pts[i+1]}`
    if (tag === 'polygon') d += ' Z'
    return d
  }
  return null
}

// ── Colour helpers ────────────────────────────────────────────

type RGBA = [number, number, number, number]

function parseCssColor(color: string): RGBA {
  if (!color || color === 'none' || color === 'transparent') return [0, 0, 0, 0]

  const rgb = color.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/)
  if (rgb) return [+rgb[1]/255, +rgb[2]/255, +rgb[3]/255, rgb[4] !== undefined ? +rgb[4] : 1]

  const h6 = color.match(/^#([0-9a-f]{6})$/i)
  if (h6) { const v = parseInt(h6[1], 16); return [(v>>16)/255, ((v>>8)&0xff)/255, (v&0xff)/255, 1] }

  const h3 = color.match(/^#([0-9a-f]{3})$/i)
  if (h3) {
    const [,r,g,b] = h3[1].split('').map(c => parseInt(c+c, 16)/255)
    return [r, g, b, 1]
  }

  const named: Record<string, RGBA> = {
    black:[0,0,0,1], white:[1,1,1,1], red:[1,0,0,1], green:[0,.5,0,1],
    blue:[0,0,1,1], yellow:[1,1,0,1], cyan:[0,1,1,1], magenta:[1,0,1,1],
    gray:[.5,.5,.5,1], grey:[.5,.5,.5,1], orange:[1,.647,0,1],
    purple:[.5,0,.5,1], brown:[.647,.165,.165,1],
  }
  return named[color.toLowerCase()] ?? [0, 0, 0, 1]
}

// ── Shape items builder ───────────────────────────────────────

/** Identity group transform — REQUIRED as the last item of every shape group.
 *  Strict importers (Lottie Lab / After Effects) assume the canonical bodymovin
 *  structure where shapes live inside a `gr` group terminated by a `tr`; a group
 *  without it (or shapes placed flat in the layer) can crash their importer. */
function identityGroupTransform(): unknown {
  return {
    ty: 'tr',
    p:  { a: 0, k: [0, 0], ix: 2 },
    a:  { a: 0, k: [0, 0], ix: 1 },
    s:  { a: 0, k: [100, 100], ix: 3 },
    r:  { a: 0, k: 0, ix: 6 },
    o:  { a: 0, k: 100, ix: 7 },
    sk: { a: 0, k: 0, ix: 4 },
    sa: { a: 0, k: 0, ix: 5 },
    nm: 'Transform',
  }
}

// ── Matrices ──────────────────────────────────────────────────

/** [a b c d e f], as in CSS matrix(). */
export type Matrix = [number, number, number, number, number, number]

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0]

const multiply = (m: Matrix, n: Matrix): Matrix => [
  m[0]*n[0] + m[2]*n[1],        m[1]*n[0] + m[3]*n[1],
  m[0]*n[2] + m[2]*n[3],        m[1]*n[2] + m[3]*n[3],
  m[0]*n[4] + m[2]*n[5] + m[4], m[1]*n[4] + m[3]*n[5] + m[5],
]

const apply = (m: Matrix, [x, y]: Pt): Pt => [m[0]*x + m[2]*y + m[4], m[1]*x + m[3]*y + m[5]]

function invert(m: Matrix): Matrix | null {
  const det = m[0]*m[3] - m[1]*m[2]
  if (Math.abs(det) < 1e-12) return null
  const [a, b, c, d] = [m[3]/det, -m[1]/det, -m[2]/det, m[0]/det]
  return [a, b, c, d, -(a*m[4] + c*m[5]), -(b*m[4] + d*m[5])]
}

/** Reads a computed transform. 3D ones are flattened, as SVG itself does. */
function parseCssMatrix(transform: string): Matrix {
  const values = transform.match(/^matrix(?:3d)?\(([^)]+)\)/)?.[1].split(',').map(Number)
  if (!values || values.some(v => !Number.isFinite(v))) return IDENTITY
  if (values.length === 6) return values as Matrix
  if (values.length === 16) return [values[0], values[1], values[4], values[5], values[12], values[13]]
  return IDENTITY
}

/**
 * Splits a matrix into scale and rotation. A half turn and a double mirror are
 * the same matrix, so the reading closest to the previous frame is used. This
 * keeps full spins and flips continuous instead of jumping at 180 degrees.
 */
export function decompose(m: Matrix, previousRotation = 0): { sx: number; sy: number; r: number } {
  const [a, b, c, d] = m
  let sx = Math.hypot(a, b)
  let sy: number
  let r: number
  if (sx > 1e-6) {
    r = Math.atan2(b, a) * (180 / Math.PI)
    sy = (a*d - b*c) / sx
  } else {
    sy = Math.hypot(c, d)
    r = sy > 1e-6 ? Math.atan2(-c, d) * (180 / Math.PI) : previousRotation
  }
  const nearest = (angle: number) => angle + 360 * Math.round((previousRotation - angle) / 360)
  const direct = nearest(r)
  const mirrored = nearest(r + 180)
  if (Math.abs(mirrored - previousRotation) < Math.abs(direct - previousRotation) - 1e-6) {
    sx = -sx; sy = -sy
    return { sx, sy, r: mirrored }
  }
  return { sx, sy, r: direct }
}

/** An element's own static transform. */
function staticMatrix(el: SVGElement): Matrix {
  const list = (el as SVGGraphicsElement).transform?.baseVal
  if (list?.numberOfItems) {
    let m = IDENTITY
    for (let i = 0; i < list.numberOfItems; i++) {
      const t = list.getItem(i).matrix
      m = multiply(m, [t.a, t.b, t.c, t.d, t.e, t.f])
    }
    return m
  }
  return withOrigin(el, parseCssMatrix(window.getComputedStyle(el).transform))
}

/** transform-origin in the element's own coordinates. */
function originOf(el: SVGElement): Pt {
  const cs = window.getComputedStyle(el)
  const [ox = 0, oy = 0] = cs.transformOrigin.split(' ').map(v => parseFloat(v) || 0)
  if (el instanceof SVGSVGElement && !el.ownerSVGElement) {
    // The root is laid out in screen pixels, not in drawing units.
    const vb = el.viewBox.baseVal
    return [vb.x + vb.width * (ox / (el.clientWidth || 1)), vb.y + vb.height * (oy / (el.clientHeight || 1))]
  }
  if (cs.getPropertyValue('transform-box') !== 'fill-box') return [ox, oy]
  try {
    const box = (el as SVGGraphicsElement).getBBox()
    return [box.x + ox, box.y + oy]
  } catch {
    return [ox, oy]
  }
}

function withOrigin(el: SVGElement, m: Matrix): Matrix {
  if (m === IDENTITY) return m
  const [ox, oy] = originOf(el)
  return multiply(multiply([1, 0, 0, 1, ox, oy], m), [1, 0, 0, 1, -ox, -oy])
}

// ── Shapes in paint order ─────────────────────────────────────

const SHAPE_TAGS = new Set(['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon'])
/** Containers whose contents are definitions, not artwork. */
const NOT_PAINTED = new Set(['defs', 'clippath', 'mask', 'symbol', 'pattern', 'marker', 'style', 'title', 'desc', 'metadata'])

/** Shapes that are next to each other in paint order and move as one. */
export interface ShapeRun {
  /** The animated element that moves them, or null when nothing does. */
  owner: SVGElement | null
  shapes: unknown[]
}

/** Appends to the last run when the owner is unchanged. */
export function appendShape(runs: ShapeRun[], owner: SVGElement | null, shape: unknown): void {
  const last = runs[runs.length - 1]
  if (last && last.owner === owner) last.shapes.push(shape)
  else runs.push({ owner, shapes: [shape] })
}

/** Lottie paints the first layer and first item last, so both are reversed. */
export function toLottieOrder(runs: ShapeRun[]): ShapeRun[] {
  return [...runs].reverse().map(run => ({ ...run, shapes: [...run.shapes].reverse() }))
}

/** `view` moves the viewBox corner to 0,0, where a Lottie canvas starts. */
function collectRuns(svgEl: SVGSVGElement, view: Matrix): ShapeRun[] {
  const runs: ShapeRun[] = []

  const walk = (el: SVGElement, owner: SVGElement | null, matrix: Matrix, opacity: number) => {
    const tag = el.tagName.toLowerCase()
    if (NOT_PAINTED.has(tag)) return
    const cs = window.getComputedStyle(el)
    if (cs.display === 'none') return

    // Motion replaces a transform attribute, so an animated element has none of
    // its own at rest. Its opacity is sampled with the motion.
    const animated = el.hasAttribute('data-rf-anim')
    const nextOwner = animated ? el : owner
    const nextMatrix = animated || el === svgEl ? matrix : multiply(matrix, staticMatrix(el))
    const nextOpacity = animated ? 1 : opacity * (parseFloat(cs.opacity) || 0)

    if (SHAPE_TAGS.has(tag)) {
      if (cs.visibility === 'hidden' || cs.visibility === 'collapse' || nextOpacity === 0) return
      const shape = buildShape(el, nextMatrix, nextOpacity)
      if (shape) appendShape(runs, nextOwner, shape)
      return
    }
    for (const child of Array.from(el.children)) walk(child as SVGElement, nextOwner, nextMatrix, nextOpacity)
  }

  walk(svgEl, null, view, 1)
  return runs
}

/** What a Lottie file of this artwork would leave out or change. */
export interface LottieLosses {
  /** Names of the parts that go missing, ready to put in a sentence. */
  missing: string[]
  /** Gradients are kept, but as one flat colour. */
  flatGradients: boolean
}

/**
 * Checks the artwork itself, whatever preset is on it, so the export dialog can
 * say what will be lost before someone spends an export on the file. Walks the
 * same visible elements as collectRuns.
 */
export function findLottieLosses(svgEl: SVGSVGElement): LottieLosses {
  const missing = new Set<string>()
  let flatGradients = false

  const walk = (el: Element) => {
    const tag = el.tagName.toLowerCase()
    if (NOT_PAINTED.has(tag)) return
    const cs = window.getComputedStyle(el)
    if (cs.display === 'none') return

    if (tag === 'text') { if (el.textContent?.trim()) missing.add('text'); return }
    if (tag === 'image') { missing.add('images'); return }
    if (tag === 'use') { missing.add('reused symbols'); return }

    // The attributes, not computed style: presets animate clip-path and filter,
    // and what a preset loses is LOTTIE_LOSSY_PRESETS' business.
    if (/url\(/.test(el.getAttribute('clip-path') ?? '') || /url\(/.test(el.getAttribute('mask') ?? '')) missing.add('clipping and masks')
    if (/url\(/.test(el.getAttribute('filter') ?? '')) missing.add('shadows and filters')

    if (SHAPE_TAGS.has(tag)) {
      for (const paint of [cs.fill, cs.stroke]) {
        if (!paint.startsWith('url(')) continue
        if (gradientColor(svgEl, paint)) flatGradients = true
        else missing.add('pattern fills')
      }
      return
    }
    for (const child of Array.from(el.children)) walk(child)
  }

  walk(svgEl)
  return { missing: [...missing], flatGradients }
}

/** The warning shown in the export dialog, or null when nothing is lost. */
export function describeLottieLosses({ missing, flatGradients }: LottieLosses, presetId: string | null): string | null {
  const parts = [...missing]
  if (presetId !== null && LOTTIE_LOSSY_PRESETS.has(presetId)) parts.push('this preset’s main effect')
  if (!parts.length && !flatGradients) return null
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0]
  return [
    parts.length ? `Lottie will leave out ${list}.` : null,
    flatGradients ? 'Gradients become one flat colour in Lottie.' : null,
    'Export animated SVG to keep everything.',
  ].filter(Boolean).join(' ')
}

/** Lottie needs one flat colour here, so a gradient becomes its average. */
function gradientColor(svgEl: Element | null, paint: string): RGBA | null {
  let el = svgEl?.querySelector(`[id="${paint.match(/#([^"')]+)/)?.[1] ?? ''}"]`)
  for (let hops = 0; el && !el.querySelector('stop') && hops < 5; hops++) {
    const href = el.getAttribute('href') ?? el.getAttribute('xlink:href')
    el = href?.startsWith('#') ? svgEl?.querySelector(`[id="${href.slice(1)}"]`) : null
  }
  const stops = [...(el?.querySelectorAll('stop') ?? [])].map(stop => {
    const cs = window.getComputedStyle(stop)
    const [r, g, b, a] = parseCssColor(cs.stopColor)
    return [r, g, b, a * (parseFloat(cs.stopOpacity) || 0)]
  })
  if (!stops.length) return null
  return [0, 1, 2, 3].map(i => stops.reduce((sum, stop) => sum + stop[i], 0) / stops.length) as RGBA
}

function paintColor(shape: SVGElement, paint: string): RGBA | null {
  if (!paint || paint === 'none') return null
  const color = paint.startsWith('url(') ? gradientColor(shape.ownerSVGElement, paint) : parseCssColor(paint)
  return color && color[3] > 0 ? color : null
}

/**
 * One SVG shape as a canonical Lottie shape GROUP (`ty:'gr'`): paths, then
 * stroke and fill, then a terminating group transform.
 */
function buildShape(shape: SVGElement, matrix: Matrix, opacity: number): unknown | null {
  const d = shapeToD(shape)
  if (!d || d.trim().length < 4) return null

  const it: unknown[] = []
  for (const bz of svgDToLottieBeziers(d)) {
    if (bz.v.length < 2) continue
    // Tangents are relative to their point, so they take the matrix without its shift.
    const linear: Matrix = [matrix[0], matrix[1], matrix[2], matrix[3], 0, 0]
    const k: LottieBezier = {
      v: bz.v.map(p => apply(matrix, p)),
      i: bz.i.map(p => apply(linear, p)),
      o: bz.o.map(p => apply(linear, p)),
      c: bz.c,
    }
    it.push({ ty: 'sh', ks: { a: 0, k }, nm: 'Path', hd: false })
  }
  if (!it.length) return null

  const cs = window.getComputedStyle(shape)
  const number = (value: string, fallback: number) => {
    const n = parseFloat(value)
    return Number.isFinite(n) ? n : fallback
  }

  // Stroke before fill: SVG paints the stroke over the fill.
  const stroke = paintColor(shape, cs.stroke)
  const strokeWidth = number(cs.strokeWidth, 1) * Math.sqrt(Math.abs(matrix[0]*matrix[3] - matrix[1]*matrix[2]))
  if (stroke && strokeWidth > 0) {
    const [r, g, b, a] = stroke
    it.push({
      ty: 'st', c: { a:0, k:[r,g,b,1] }, o: { a:0, k: number(cs.strokeOpacity, 1) * a * opacity * 100 }, w: { a:0, k: strokeWidth },
      lc: cs.strokeLinecap === 'round' ? 2 : cs.strokeLinecap === 'square' ? 3 : 1,
      lj: cs.strokeLinejoin === 'round' ? 2 : cs.strokeLinejoin === 'bevel' ? 3 : 1,
      ml: number(cs.strokeMiterlimit, 4),
      nm: 'Stroke', hd: false,
    })
  }

  const fill = paintColor(shape, cs.fill)
  if (fill) {
    const [r, g, b, a] = fill
    it.push({
      ty: 'fl', c: { a:0, k:[r,g,b,1] }, o: { a:0, k: number(cs.fillOpacity, 1) * a * opacity * 100 },
      r: cs.fillRule === 'evenodd' ? 2 : 1, nm: 'Fill', hd: false,
    })
  }

  it.push(identityGroupTransform())
  return { ty: 'gr', nm: shape.id || 'Shape', np: it.length, cix: 2, bm: 0, hd: false, it }
}

// ── Lottie property helpers ───────────────────────────────────

// LINEAR bezier easing (control points on the diagonal). We simplify sampled
// curves with RDP assuming linear interpolation between kept keyframes, so the
// emitted easing must be linear too — the curve shape lives in keyframe
// placement, not the easing handles. x/y MUST be single-element arrays: strict
// importers (Lottie Lab, AE) index them per dimension; bare scalars → NaN.
const LINEAR = () => ({ o: { x: [1/3], y: [1/3] }, i: { x: [2/3], y: [2/3] } })

const round3 = (n: number) => Math.round(n * 1000) / 1000

/**
 * Ramer–Douglas–Peucker simplification over a sampled channel.
 * Keeps only the keyframes needed to reproduce the sampled curve within `tol`
 * under linear interpolation. This is what makes exports editor-friendly:
 * per-frame baking (one keyframe per frame × 80 layers × 4 channels) forces
 * tools that build editable curve objects per keyframe (Lottie Lab, AE) to
 * allocate tens of thousands of them — enough to OOM the importer tab.
 * Typical reduction here: 190+ samples → 4–10 keyframes per channel.
 */
function rdpSimplify(frames: Array<{ t:number; vec:number[] }>, tol: number): Array<{ t:number; vec:number[] }> {
  if (frames.length <= 2) return frames
  const keep = new Uint8Array(frames.length)
  keep[0] = keep[frames.length - 1] = 1
  const stack: Array<[number, number]> = [[0, frames.length - 1]]
  while (stack.length) {
    const [a, b] = stack.pop()!
    if (b - a < 2) continue
    const fa = frames[a], fb = frames[b]
    const dt = (fb.t - fa.t) || 1
    let maxD = -1, maxI = -1
    for (let i = a + 1; i < b; i++) {
      const u = (frames[i].t - fa.t) / dt
      let d = 0
      for (let k = 0; k < fa.vec.length; k++) {
        const lin = fa.vec[k] + (fb.vec[k] - fa.vec[k]) * u
        const dev = Math.abs(frames[i].vec[k] - lin)
        if (dev > d) d = dev
      }
      if (d > maxD) { maxD = d; maxI = i }
    }
    if (maxD > tol && maxI > 0) {
      keep[maxI] = 1
      stack.push([a, maxI], [maxI, b])
    }
  }
  return frames.filter((_, i) => keep[i] === 1)
}

/** Animated scalar property (opacity, rotation) with RDP reduction. */
function lottieScalar(frames: Array<{ t:number; v:number }>, tol: number): Record<string, unknown> {
  if (!frames.length) return { a:0, k:0 }
  const v0 = frames[0].v
  if (frames.every(f => Math.abs(f.v - v0) <= tol)) return { a:0, k: round3(v0) }
  const kept = rdpSimplify(frames.map(f => ({ t:f.t, vec:[f.v] })), tol)
  // Modern keyframe format: no deprecated `e` — each keyframe interpolates to
  // the next keyframe's `s`; the final keyframe holds.
  return { a:1, k: kept.map((f, i) =>
    i === kept.length - 1 ? { t:f.t, s:[round3(f.vec[0])] } : { t:f.t, s:[round3(f.vec[0])], ...LINEAR() },
  )}
}

/** Animated vector property (position, scale) with RDP reduction. */
function lottieVec(frames: Array<{ t:number; v:[number,number,number] }>, tol: number): Record<string, unknown> {
  if (!frames.length) return { a:0, k:[0,0,0] }
  const v0 = frames[0].v
  if (frames.every(f => Math.abs(f.v[0]-v0[0])<=tol && Math.abs(f.v[1]-v0[1])<=tol && Math.abs(f.v[2]-v0[2])<=tol)) {
    return { a:0, k: v0.map(round3) }
  }
  const kept = rdpSimplify(frames.map(f => ({ t:f.t, vec:f.v as number[] })), tol)
  return { a:1, k: kept.map((f, i) =>
    i === kept.length - 1 ? { t:f.t, s:f.vec.map(round3) } : { t:f.t, s:f.vec.map(round3), ...LINEAR() },
  )}
}

// ── Main export builder ───────────────────────────────────────

export function buildLottieJson(
  svgEl:  SVGSVGElement,
  preset: Preset,
  params: AnimParams,
): LottieDocument {
  const vb          = svgEl.viewBox?.baseVal
  const W           = vb?.width  ?? 400
  const H           = vb?.height ?? 400
  const view: Matrix = [1, 0, 0, 1, -(vb?.x ?? 0), -(vb?.y ?? 0)]
  // The whole play: staggered elements finish well after baseDuration, and
  // bounce and in-out come back again.
  const duration    = computeCycleDuration(svgEl) / 1000
  const totalFrames = Math.max(1, Math.round(duration * FRAME_RATE))

  // ── Pass 1: geometry ─────────────────────────────────────────
  // Read colours with the artwork on show. Some presets animate fill opacity,
  // so the frame that happens to be on screen can be half faded.
  stepToTime(svgEl, params.direction === 'out' ? 0 : computeSequenceDuration(svgEl) / 1000)
  const runs = toLottieOrder(collectRuns(svgEl, view))

  // ── Pass 2: motion ───────────────────────────────────────────
  // Each owner moves with every ancestor, animated or not.
  interface Link { el: SVGElement; fixed: Matrix | null; opacity: number }
  interface Motion {
    chain: Link[]
    /** Undoes the resting position already baked into the points. */
    unrest: Matrix
    pivot: Pt
    opacity: number[]
    position: Pt[]
    scale: Pt[]
    rotation: number[]
  }
  const motions = new Map<SVGElement, Motion>()

  for (const { owner } of runs) {
    if (!owner || motions.has(owner)) continue
    const chain: Link[] = []
    for (let el: SVGElement | null = owner; el; el = el.parentElement as SVGElement | null) {
      const animated = el.hasAttribute('data-rf-anim')
      const fixed = animated ? null : el === svgEl ? IDENTITY : staticMatrix(el)
      chain.unshift({ el, fixed, opacity: parseFloat(window.getComputedStyle(el).opacity) || 0 })
      if (el === svgEl) break
    }
    const rest = chain.reduce<Matrix>((m, link) => multiply(m, link.fixed ?? IDENTITY), view)
    motions.set(owner, {
      chain, unrest: invert(rest) ?? IDENTITY, pivot: apply(rest, originOf(owner)),
      opacity: [], position: [], scale: [], rotation: [],
    })
  }

  for (let f = 0; f <= totalFrames; f++) {
    stepToTime(svgEl, (f / totalFrames) * duration)
    svgEl.getBoundingClientRect() // force layout flush

    const seen = new Map<SVGElement, { matrix: Matrix; opacity: number }>()
    const sample = (el: SVGElement) => {
      let value = seen.get(el)
      if (!value) {
        const cs = window.getComputedStyle(el)
        const opacity = parseFloat(cs.opacity)
        value = {
          matrix: withOrigin(el, parseCssMatrix(cs.transform)),
          opacity: Number.isFinite(opacity) ? opacity : 1,
        }
        seen.set(el, value)
      }
      return value
    }

    motions.forEach(motion => {
      let matrix = view
      let opacity = 1
      for (const link of motion.chain) {
        const now = link.fixed ? { matrix: link.fixed, opacity: link.opacity } : sample(link.el)
        matrix = multiply(matrix, now.matrix)
        opacity *= now.opacity
      }
      matrix = multiply(matrix, motion.unrest)
      const { sx, sy, r } = decompose(matrix, motion.rotation.at(-1) ?? 0)
      motion.opacity.push(opacity)
      motion.position.push(apply(matrix, motion.pivot))
      motion.scale.push([sx, sy])
      motion.rotation.push(r)
    })
  }

  restorePlayback(svgEl)

  // ── Build layers ─────────────────────────────────────────────
  // RDP tolerances per property — tight enough to be imperceptible, loose
  // enough to collapse per-frame samples into a handful of keyframes.
  const TOL_OPACITY  = 1.0                          // 0–100 scale
  const TOL_POSITION = Math.max(W, H) * 0.002       // ~0.3px on a 144 viewBox
  const TOL_SCALE    = 0.5                          // percent
  const TOL_ROTATION = 0.5                          // degrees

  const still = (k: unknown) => ({ a: 0, k })

  const layers: LottieLayer[] = runs.map(({ owner, shapes }, i) => {
    const motion = owner && motions.get(owner)
    const ks = motion
      ? {
          o: lottieScalar(motion.opacity.map((v, t) => ({ t, v: v * 100 })), TOL_OPACITY),
          r: lottieScalar(motion.rotation.map((v, t) => ({ t, v })), TOL_ROTATION),
          p: lottieVec(motion.position.map(([x, y], t) => ({ t, v: [x, y, 0] as [number,number,number] })), TOL_POSITION),
          a: still([round3(motion.pivot[0]), round3(motion.pivot[1]), 0]),
          s: lottieVec(motion.scale.map(([x, y], t) => ({ t, v: [x*100, y*100, 100] as [number,number,number] })), TOL_SCALE),
        }
      : { o: still(100), r: still(0), p: still([0, 0, 0]), a: still([0, 0, 0]), s: still([100, 100, 100]) }

    return {
      ddd: 0, ind: i+1, ty: 4,
      nm:  owner ? owner.id || `${owner.tagName} ${i+1}` : `Still artwork ${i+1}`,
      sr:  1,
      ks, shapes,
      ao: 0, ip: 0, op: totalFrames, st: 0, bm: 0,
    }
  })

  return {
    v: LOTTIE_VERSION, nm: `Reframe — ${preset.name}`,
    fr: FRAME_RATE, ip: 0, op: totalFrames, w: W, h: H, ddd: 0,
    assets: [], layers,
    meta: { g:'The Reframe', preset:preset.id, category:preset.category, generatedAt:new Date().toISOString() },
  }
}

export function exportLottie(svgEl: SVGSVGElement, preset: Preset, params: AnimParams): void {
  const doc  = buildLottieJson(svgEl, preset, params)
  // Compact output + round floats to 3 decimals (sub-pixel, imperceptible).
  // Full-precision floats and pretty-print bloat these files 2–3× — a real
  // concern for importer memory on complex, many-layer animations.
  const round = (_k: string, v: unknown) => (typeof v === 'number' && isFinite(v) ? Math.round(v * 1000) / 1000 : v)
  const json = JSON.stringify(doc, round)
  triggerDownload(new Blob([json], { type:'application/json' }), `reframe-${preset.id}.json`)
}

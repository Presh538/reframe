/**
 * CSS export: a stylesheet and a small page that uses it.
 *
 * The markup is the artwork as it was uploaded, plus class names. Everything
 * that moves it lives in the stylesheet, inside a reduced-motion query, so
 * visitors who ask for less motion simply see the finished drawing.
 */

import { zipSync, strToU8 } from 'fflate'
import { hash } from '@/lib/billing/export-rules'
import { animatedElements, computeCycleDuration } from '@/lib/svg/animate'
import { addBackground } from '@/lib/svg/artwork'
import { makeSelfLooping, parseKeyframes, type Keyframe } from './loop'

/** What presets write inline and the stylesheet takes over. The rest of `style` belongs to the file. */
const MOVED = ['--rf-L', '--rf-fo', 'stroke-dasharray', 'stroke-dashoffset', 'transform-box', 'transform-origin']

/** Writes a keyframes block with one frame per line. */
export function formatKeyframes(name: string, frames: Keyframe[]): string {
  const lines = frames.map(({ offset, body }) => {
    const declarations = body.split(';').map(part => part.trim().replace(/\s+/g, ' ')).filter(Boolean)
    return `  ${Number((offset * 100).toFixed(4))}% { ${declarations.join('; ')}; }`
  })
  return `@keyframes ${name} {\n${lines.join('\n')}\n}`
}

const rule = (selector: string, declarations: string[], indent = '') =>
  `${indent}${selector} {\n${declarations.map(line => `${indent}  ${line};`).join('\n')}\n${indent}}`

export interface CssExport { css: string; svg: string }

export function buildCssExport(
  svgEl: SVGSVGElement,
  { loop = false, background = null }: { loop?: boolean; background?: string | null } = {},
): CssExport {
  const clone = svgEl.cloneNode(true) as SVGSVGElement
  addBackground(clone, background)
  const moving = animatedElements(clone)
  const sheet = clone.querySelector<SVGStyleElement>('style[data-rf]')
  if (!sheet || moving.length === 0) throw new Error('No animation found. Apply an animation before exporting.')

  // The preview may be paused or part-way through.
  moving.forEach(el => { el.style.animationDelay = `${parseFloat(el.getAttribute('data-rf-delay') ?? '0') || 0}s` })
  if (loop) makeSelfLooping(clone, computeCycleDuration(svgEl) / 1000)
  const keyframes = parseKeyframes(sheet.textContent ?? '')
  sheet.remove()

  // Line-drawing presets trace shapes that have no outline. That outline goes
  // in the stylesheet, and the markup gets its own paint back. The values are
  // read from the screen, because a style rule in the file can beat them.
  const paint = new Map<Element, string[]>()
  const traced = '[data-rf-stroke-added], [data-rf-sw-added], [data-rf-fill-saved]'
  const onScreen = svgEl.querySelectorAll<SVGElement>(traced)
  clone.querySelectorAll<SVGElement>(traced).forEach((el, i) => {
    const shown = getComputedStyle(onScreen[i])
    const lines: string[] = []
    if (el.hasAttribute('data-rf-fill-saved')) {
      lines.push(`fill: ${shown.fill}`)
      el.setAttribute('fill', el.getAttribute('data-rf-fill-saved')!)
    }
    if (el.hasAttribute('data-rf-stroke-added')) {
      const follows = el.getAttribute('stroke') === 'currentColor' && shown.stroke === shown.color
      lines.push(`stroke: ${follows ? 'currentColor' : shown.stroke}`)
      el.removeAttribute('stroke')
    }
    if (el.hasAttribute('data-rf-sw-added')) {
      if (shown.stroke !== 'none') lines.push(`stroke-width: ${shown.strokeWidth}`)
      el.removeAttribute('stroke-width')
    }
    paint.set(el, lines)
  })

  // Names that cannot meet another export, or the site's own, on one page.
  const scope = `rf-${hash(`${svgEl.outerHTML}${loop}${background}`).slice(-6)}`
  const names = new Map<string, string>()
  const rules = new Map<string, string>()
  let rootLines: string[] | null = null

  for (const el of moving) {
    const { style } = el
    const frames = style.animationName
    if (keyframes.has(frames) && !names.has(frames)) names.set(frames, `${scope}-move-${names.size + 1}`)
    const lines = [
      `animation: ${[
        names.get(frames) ?? frames, style.animationDuration, style.animationTimingFunction, style.animationDelay,
        style.animationIterationCount, style.animationDirection, style.animationFillMode,
      ].filter(Boolean).join(' ')}`,
      ...MOVED.flatMap(property => {
        const value = style.getPropertyValue(property).trim()
        // Outline lengths come with more digits than anyone can see.
        return value ? [`${property}: ${value.replace(/\d+\.\d{4,}/g, n => String(Number(Number(n).toFixed(3))))}`] : []
      }),
      ...(paint.get(el) ?? []),
    ]
    for (const property of ['animation', 'will-change', ...MOVED]) style.removeProperty(property)

    if (el === clone) { rootLines = lines; continue }
    const key = lines.join('\n')
    if (!rules.has(key)) rules.set(key, `${scope}-${rules.size + 1}`)
    el.classList.add(rules.get(key)!)
  }

  // Editor sizing and bookkeeping stay behind.
  for (const el of [clone, ...clone.querySelectorAll<SVGElement>('*')]) {
    for (const { name } of [...el.attributes]) if (name.startsWith('data-rf')) el.removeAttribute(name)
    if (el.getAttribute('style') === '') el.removeAttribute('style')
    if (el.getAttribute('class') === '') el.removeAttribute('class')
  }
  clone.removeAttribute('style')
  clone.classList.add(scope)
  const { width, height } = clone.viewBox.baseVal
  clone.setAttribute('width', String(width))
  clone.setAttribute('height', String(height))

  const motion = [
    ...(rootLines ? [rule(`.${scope}`, rootLines, '  ')] : []),
    ...[...rules].map(([key, name]) => rule(`.${scope} .${name}`, key.split('\n'), '  ')),
  ]
  const css = [
    rule(`.${scope}`, ['display: block', 'max-width: 100%', 'height: auto']),
    `/* Visitors who prefer less motion see the finished drawing. */\n@media (prefers-reduced-motion: no-preference) {\n${motion.join('\n\n')}\n}`,
    ...[...names].map(([from, to]) => formatKeyframes(to, keyframes.get(from)!)),
  ].join('\n\n')

  return { css: `${css}\n`, svg: clone.outerHTML }
}

const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** A page that plays the animation as it is, and shows what to copy. */
export function buildCssPage(svg: string, title: string, stylesheet: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <link rel="stylesheet" href="${stylesheet}">
</head>
<body>
<!-- To use this on your site, link the stylesheet and copy the svg below. -->
${svg}
</body>
</html>
`
}

export function exportCss(
  svgEl: SVGSVGElement, id: string, title: string, loop: boolean, background: string | null,
): void {
  const { css, svg } = buildCssExport(svgEl, { loop, background })
  const name = `reframe-${id}`
  const zip = zipSync({
    [`${name}/${name}.css`]: strToU8(css),
    [`${name}/${name}.html`]: strToU8(buildCssPage(svg, title, `${name}.css`)),
  })
  triggerDownload(new Blob([new Uint8Array(zip)], { type: 'application/zip' }), `${name}.zip`)
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  // Must be in the document before .click() — Firefox silently ignores
  // programmatic clicks on detached anchor elements.
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

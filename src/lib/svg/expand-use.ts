/**
 * Turns `<use href="#shape">` into a real copy of the shape.
 *
 * The safety cleaner drops `<use>`, because it can point outside the file, so
 * repeated shapes used to vanish on upload. Real copies are safe to keep, and
 * can also be recoloured, animated and exported to Lottie like any other shape.
 */
const SVG_NS = 'http://www.w3.org/2000/svg'
const XLINK = 'http://www.w3.org/1999/xlink'
/** A tiny file can ask for billions of copies by nesting them. */
const MAX_ELEMENTS = 20_000
const MAX_ROUNDS = 8

const OWN = new Set(['href', 'xlink:href', 'x', 'y', 'width', 'height', 'id', 'transform'])
const hrefOf = (el: Element) => el.getAttribute('href') ?? el.getAttributeNS(XLINK, 'href')
const size = (el: Element, name: string, fallback: number) => {
  const raw = el.getAttribute(name)
  const value = parseFloat(raw ?? '')
  return Number.isFinite(value) && !raw?.trim().endsWith('%') ? value : fallback
}

/** Fits a symbol's viewBox into the space it was given, centred, as browsers do by default. */
function fitViewBox(use: Element, symbol: Element): string {
  const box = symbol.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number)
  if (box?.length !== 4 || box.some(n => !Number.isFinite(n)) || box[2] <= 0 || box[3] <= 0) return ''
  const width = size(use, 'width', size(symbol, 'width', box[2]))
  const height = size(use, 'height', size(symbol, 'height', box[3]))
  const k = Math.min(width / box[2], height / box[3])
  return `translate(${(width - box[2] * k) / 2 - box[0] * k} ${(height - box[3] * k) / 2 - box[1] * k}) scale(${k})`
}

export function expandUses(raw: string): string {
  if (!/<(\w+:)?use[\s>/]/i.test(raw)) return raw
  const doc = new DOMParser().parseFromString(raw, 'image/svg+xml')
  if (doc.querySelector('parsererror')) return raw
  let total = doc.getElementsByTagName('*').length

  for (let round = 0; round < MAX_ROUNDS; round++) {
    const uses = [...doc.getElementsByTagNameNS(SVG_NS, 'use')]
    if (!uses.length) break
    const byId = new Map([...doc.querySelectorAll('[id]')].reverse().map(el => [el.id, el]))

    for (const use of uses) {
      // A copy inside another copy may have gone with it already.
      if (!use.isConnected) continue
      const href = hrefOf(use)
      const source = href?.startsWith('#') ? byId.get(href.slice(1)) : undefined
      // Never one that contains itself. Pictures are left for the checks that come next.
      if (!source || source.contains(use) || source.localName === 'image') { use.remove(); continue }
      total += source.getElementsByTagName('*').length + 2
      if (total > MAX_ELEMENTS) return new XMLSerializer().serializeToString(doc)

      const copy = source.cloneNode(true) as Element
      copy.removeAttribute('id')
      copy.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'))
      const move = [use.getAttribute('transform'), `translate(${size(use, 'x', 0)} ${size(use, 'y', 0)})`].filter(Boolean).join(' ')
      const rest = [...use.attributes].filter(a => !OWN.has(a.name) && !a.name.startsWith('xmlns'))

      // A clip path may hold shapes but not groups.
      if (use.parentElement?.localName === 'clipPath' && !['g', 'symbol', 'svg'].includes(copy.localName)) {
        copy.setAttribute('transform', `${move} ${copy.getAttribute('transform') ?? ''}`.trim())
        for (const { name, value } of rest) if (!copy.hasAttribute(name)) copy.setAttribute(name, value)
        use.replaceWith(copy)
        continue
      }

      const group = doc.createElementNS(SVG_NS, 'g')
      for (const { name, value } of rest) group.setAttribute(name, value)
      if (use.id) group.id = use.id
      if (copy.localName === 'symbol' || copy.localName === 'svg') {
        const inner = doc.createElementNS(SVG_NS, 'g')
        for (const { name, value } of [...copy.attributes]) {
          if (!/^(viewBox|width|height|x|y|preserveAspectRatio|overflow|id|xmlns.*|version)$/.test(name)) inner.setAttribute(name, value)
        }
        inner.append(...copy.childNodes)
        group.setAttribute('transform', `${move} ${fitViewBox(use, source)}`.trim())
        group.append(inner)
      } else {
        group.setAttribute('transform', move)
        group.append(copy)
      }
      use.replaceWith(group)
    }
  }
  return new XMLSerializer().serializeToString(doc)
}

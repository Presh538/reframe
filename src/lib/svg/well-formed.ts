/**
 * The safety cleaner writes HTML, which is looser than SVG: a non-breaking space
 * becomes `&nbsp;`, `xlink:` is used without being declared, and the header of an
 * older Illustrator file is left behind as text. The editor reads artwork as strict
 * XML, so any of these used to end in an empty canvas.
 */

/** Characters XML does not allow at all. */
// eslint-disable-next-line no-control-regex
const NOT_ALLOWED = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g

export function parsesAsSvg(source: string): boolean {
  const doc = new DOMParser().parseFromString(source, 'image/svg+xml')
  return !doc.querySelector('parsererror') && doc.documentElement.localName === 'svg'
}

/** Artwork that is fine already comes back exactly as it was. Null when there is no drawing in it. */
export function wellFormedSvg(clean: string): string | null {
  if (parsesAsSvg(clean)) return clean
  // Nothing loads or runs in a document made this way.
  const svg = new DOMParser().parseFromString(clean.replace(NOT_ALLOWED, ''), 'text/html').querySelector('svg')
  if (!svg) return null
  const source = new XMLSerializer().serializeToString(svg)
  return parsesAsSvg(source) ? source : null
}

/** Illustrator can also save SVG as UTF-16, which reads as nonsense when taken for UTF-8. */
export async function readSvgText(file: Blob): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8'
  return new TextDecoder(encoding).decode(bytes)
}

/**
 * Rules about exports that the server, the export dialog and the tests share.
 * No I/O here, so the dialog can say what an export will do before it runs.
 */

export const EXPORT_FORMATS = ['gif', 'webm', 'lottie', 'svg', 'css', 'embed'] as const

/**
 * Formats that can carry the watermark. The rest have no frames to stamp, so
 * once the free allowance is gone they need a plan rather than a mark.
 */
const WATERMARKABLE = new Set<string>(['gif', 'webm'])
export const canWatermark = (format: string): boolean => WATERMARKABLE.has(format)

/**
 * Whether two artwork ids describe the same project.
 *
 * An id is `<source hash>:<file name hash>`. Either half is enough: a client
 * who sends back a corrected logo.svg, or a file that was only renamed, is
 * still the project the customer paid for. That also lets two different files
 * with one name share a pass, which is the cheaper mistake of the two.
 */
export function sameArtwork(a: string, b: string): boolean {
  const [sourceA, nameA] = a.split(':')
  const [sourceB, nameB] = b.split(':')
  return sourceA === sourceB || nameA === nameB
}

/** cyrb53: fast, synchronous, and only ever used to compare, never to secure. */
export function hash(text: string): string {
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ code, 2654435761)
    h2 = Math.imul(h2 ^ code, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)
}

/** Identifies an artwork by its content and its file name. */
export function artworkIdFor(source: string, fileName: string): string {
  return `${hash(source)}:${hash(fileName.trim().toLowerCase())}`
}

export const ARTWORK_ID_PATTERN = /^[a-z0-9]{1,16}:[a-z0-9]{1,16}$/

export type ProjectPass = { availableUntil: string; artworkId: string | null }

/** What the next export will be, as far as the client can tell beforehand. */
export type ExportOutlook =
  | { kind: 'unlimited' }
  | { kind: 'pass'; until: string }
  | { kind: 'binds_pass'; until: string }
  | { kind: 'free'; remaining: number }
  | { kind: 'sign_in' }
  | { kind: 'limit' }

/** Mirrors the order the server applies in beginExport. The server decides. */
export function exportOutlook(input: {
  unlimited: boolean
  authenticated: boolean
  passes: ProjectPass[]
  freeRemaining: number
  artworkId: string | null
}): ExportOutlook {
  if (input.unlimited) return { kind: 'unlimited' }
  if (!input.authenticated) return { kind: 'sign_in' }
  const { artworkId } = input
  if (artworkId) {
    const bound = input.passes.find(pass => pass.artworkId && sameArtwork(pass.artworkId, artworkId))
    if (bound) return { kind: 'pass', until: bound.availableUntil }
    const open = input.passes.find(pass => !pass.artworkId)
    if (open) return { kind: 'binds_pass', until: open.availableUntil }
  }
  return input.freeRemaining > 0 ? { kind: 'free', remaining: input.freeRemaining } : { kind: 'limit' }
}

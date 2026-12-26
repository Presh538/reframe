import { gunzipSync } from 'node:zlib'
import { MAX_COMPRESSED_BYTES, MAX_SOURCE_BYTES } from './format'

export type SourceProblem = 'too_large' | 'unreadable' | 'unsafe'

// The editor cleans artwork before it reaches here, so a match means the
// request did not come from the editor. It is refused, not repaired: quietly
// changing saved work would be worse than an error.
const UNSAFE = [
  /<\s*(?:[\w-]+:)?(?:script|foreignObject|iframe|embed|object|link)[\s>/]/i,
  /<[^>]*[\s/"']on\w+\s*=/i,
  /<[^>]*=\s*["']?\s*javascript:/i,
]

/** Checks an uploaded source and returns the bytes to store. */
export function readSource(base64: string): { ok: true; bytes: Buffer } | { ok: false; problem: SourceProblem } {
  const bytes = Buffer.from(base64, 'base64')
  if (bytes.length > MAX_COMPRESSED_BYTES) return { ok: false, problem: 'too_large' }

  let svg: string
  try {
    // The cap applies while unpacking, so a tiny file cannot fill the memory.
    svg = gunzipSync(bytes, { maxOutputLength: MAX_SOURCE_BYTES }).toString('utf8')
  } catch (error) {
    const tooLarge = (error as NodeJS.ErrnoException).code === 'ERR_BUFFER_TOO_LARGE'
    return { ok: false, problem: tooLarge ? 'too_large' : 'unreadable' }
  }

  if (!/<svg[\s>/]/i.test(svg)) return { ok: false, problem: 'unreadable' }
  if (UNSAFE.some(pattern => pattern.test(svg))) return { ok: false, problem: 'unsafe' }
  return { ok: true, bytes }
}

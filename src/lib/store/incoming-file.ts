import { readSvgText } from '@/lib/svg/well-formed'

/**
 * Carries a file picked on another screen into the editor, with what to do to
 * it if that was asked for. A File cannot go through the address, and both
 * screens share this module while the app is open.
 *
 * After a release, a page that was already open loads the editor from scratch and
 * loses this module, so a copy waits in sessionStorage until the editor takes it.
 */
const KEY = 'rf-incoming-v1'
let incoming: File | null = null
let incomingPrompt = ''

export function clearIncoming(): void {
  incoming = null
  incomingPrompt = ''
  try { sessionStorage.removeItem(KEY) } catch { /* storage is blocked, so there is none */ }
}

/** Resolves once it is safe to leave the page. */
export async function passFileToEditor(file: File, prompt = ''): Promise<void> {
  clearIncoming()
  incoming = file
  incomingPrompt = prompt
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ name: file.name, text: await readSvgText(file), prompt }))
  } catch { /* too large, or storage is blocked: it still travels in memory */ }
}

/** Picks up the copy, if this page has started from scratch since. */
function collect(): void {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return
    sessionStorage.removeItem(KEY)
    if (incoming) return
    const { name, text, prompt } = JSON.parse(raw) as { name: string; text: string; prompt: string }
    incoming = new File([text], name, { type: 'image/svg+xml' })
    incomingPrompt = prompt
  } catch { /* nothing usable was kept */ }
}

/** Whether one is waiting. Leaves it there. */
export function hasIncomingFile(): boolean {
  collect()
  return incoming !== null
}

export function takeIncomingFile(): File | null {
  collect()
  const file = incoming
  incoming = null
  return file
}

export function takeIncomingPrompt(): string {
  collect()
  const prompt = incomingPrompt
  incomingPrompt = ''
  return prompt
}

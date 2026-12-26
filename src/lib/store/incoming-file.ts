/**
 * Carries a file picked on another screen into the editor, with what to do to
 * it if that was asked for. A File cannot go through the address, and both
 * screens share this module while the app is open.
 */
let incoming: File | null = null
let incomingPrompt = ''

export const passFileToEditor = (file: File, prompt = '') => {
  incoming = file
  incomingPrompt = prompt
}

export function takeIncomingFile(): File | null {
  const file = incoming
  incoming = null
  return file
}

export function takeIncomingPrompt(): string {
  const prompt = incomingPrompt
  incomingPrompt = ''
  return prompt
}

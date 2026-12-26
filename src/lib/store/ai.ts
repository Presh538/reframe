/**
 * What the AI prompt needs to remember while the editor is open: the parts it
 * points at, and every version it has made. Kept out of the editor store, so
 * choosing a part is not a step to undo.
 */
import { create } from 'zustand'
import type { Look } from '@/lib/custom-animation/ai-reply'
import type { Part } from '@/lib/custom-animation/parts'

export interface AiVersion {
  /** 0 is how it looked before the first request. */
  number: number
  /** The version it was made from, which is where Undo goes. */
  from: number
  prompt: string
  parts: string[]
  title: string
  reply: string
  next: string[]
  look: Look
}

const MAX_VERSIONS = 30
const keep = (versions: AiVersion[], number: number | null, look: Look) =>
  versions.map(version => (version.number === number ? { ...version, look } : version))

interface AiState {
  parts: Part[]
  /** Pointed at in the list of parts, to show which one it is. */
  hint: string | null
  versions: AiVersion[]
  current: number | null
  choose: (part: Part | null, add?: boolean) => void
  drop: (id: string) => void
  setHint: (id: string | null) => void
  addVersion: (before: Look, version: Omit<AiVersion, 'number' | 'from'>) => void
  /** Moves to another version. `leaving` keeps changes made by hand to this one. */
  setCurrent: (number: number, leaving: Look) => void
  reset: () => void
}

export const useAiStore = create<AiState>()((set) => ({
  parts: [],
  hint: null,
  versions: [],
  current: null,
  choose: (part, add) => set(({ parts }) => {
    if (!part) return add ? {} : { parts: [] }
    if (!add) return { parts: [part] }
    return { parts: parts.some(p => p.id === part.id) ? parts.filter(p => p.id !== part.id) : [...parts, part].slice(-8) }
  }),
  drop: id => set(({ parts }) => ({ parts: parts.filter(p => p.id !== id) })),
  setHint: hint => set({ hint }),
  addVersion: (before, version) => set(({ versions, current }) => {
    const start: AiVersion[] = versions.length ? keep(versions, current, before) : [{ number: 0, from: 0, prompt: '', parts: [], title: 'Before AI', reply: '', next: [], look: before }]
    const number = start.at(-1)!.number + 1
    const all = [...start, { ...version, number, from: current ?? 0 }]
    // The starting point always stays.
    return { versions: all.length > MAX_VERSIONS ? [all[0], ...all.slice(2)] : all, current: number }
  }),
  setCurrent: (number, leaving) => set(({ versions, current }) => ({ versions: keep(versions, current, leaving), current: number })),
  reset: () => set({ parts: [], hint: null, versions: [], current: null }),
}))

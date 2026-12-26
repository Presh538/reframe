/** Talks to /api/projects from the browser. */
import { gunzipSync, gzipSync, strFromU8, strToU8 } from 'fflate'
import type { ProjectDetail, ProjectState, ProjectSummary } from './format'

/** `code` is the server's, or 'offline' when no answer arrived. */
export class ProjectError extends Error {
  constructor(readonly code: string, message: string, readonly extra: Record<string, unknown> = {}) {
    super(message)
    this.name = 'ProjectError'
  }
}

const GENERIC = 'Saving isn’t working right now. We’ll keep trying.'
/** Browsers refuse a keepalive request with a larger body. */
const MAX_KEEPALIVE_BYTES = 60_000

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, {
      cache: 'no-store',
      ...init,
      ...(init.body ? { headers: { 'Content-Type': 'application/json' } } : {}),
    })
  } catch {
    throw new ProjectError('offline', 'You’re offline. We’ll save when you’re back.')
  }
  const body = await response.json().catch(() => null) as Record<string, unknown> | null
  if (response.ok && body) return body as T
  throw new ProjectError(
    typeof body?.code === 'string' ? body.code : 'unavailable',
    typeof body?.error === 'string' ? body.error : GENERIC,
    body ?? {},
  )
}

const send = (method: string, value: unknown): RequestInit => {
  const body = JSON.stringify(value)
  // Lets a save finish when the tab is closing.
  return { method, body, keepalive: body.length < MAX_KEEPALIVE_BYTES }
}

export function packSource(svg: string): string {
  const bytes = gzipSync(strToU8(svg))
  let binary = ''
  // In pieces: spreading a whole file into one call overflows the stack.
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}

export const unpackSource = (packed: string): string =>
  strFromU8(gunzipSync(Uint8Array.from(atob(packed), char => char.charCodeAt(0))))

export const fetchProjects = () => request<{ projects: ProjectSummary[]; limit: number | null }>('/api/projects')

export const fetchProject = async (id: string) =>
  (await request<{ project: ProjectDetail }>(`/api/projects/${id}`)).project

export const createProject = async (input: { id: string; name: string; source: string; state: ProjectState }) =>
  (await request<{ project: ProjectSummary }>('/api/projects', send('POST', input))).project

export const updateProject = async (
  id: string,
  change: { revision: number; name?: string; source?: string; state?: ProjectState },
) => (await request<{ project: ProjectSummary }>(`/api/projects/${id}`, send('PATCH', change))).project

export const deleteProject = (id: string) => request<{ ok: true }>(`/api/projects/${id}`, { method: 'DELETE' })

export const restoreProject = async (id: string) =>
  (await request<{ project: ProjectSummary }>(`/api/projects/${id}/restore`, { method: 'POST' })).project

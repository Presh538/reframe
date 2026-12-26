import 'server-only'

import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentAppUser } from '@/lib/auth/current-user'
import type { AppUser } from '@/lib/db/schema'
import { checkRateLimit, RateLimitUnavailableError } from '@/lib/rate-limit'
import type { SourceProblem } from './source'

const NO_STORE = { 'Cache-Control': 'private, no-store, max-age=0' }

export const ok = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: NO_STORE })

/** `code` is for the editor to act on; `error` is shown to the person as is. */
export const fail = (status: number, code: string, error: string, extra: Record<string, unknown> = {}) =>
  NextResponse.json({ error, code, ...extra }, { status, headers: NO_STORE })

export const notFound = () => fail(404, 'not_found', 'This project doesn’t exist or was deleted.')
export const badRequest = () => fail(400, 'invalid', 'This project couldn’t be read. Reload the page and try again.')
export const limitReached = (limit: number) =>
  fail(403, 'project_limit', `Free accounts keep ${limit} projects. Delete one or upgrade to Pro to save more.`, { limit })

const SOURCE_PROBLEMS: Record<SourceProblem, [status: number, message: string]> = {
  too_large: [413, 'This artwork is too large to save. You can still animate and export it.'],
  unreadable: [400, 'This artwork couldn’t be read as an SVG.'],
  unsafe: [400, 'This artwork contains a script, so it can’t be saved.'],
}
export const sourceProblem = (problem: SourceProblem) =>
  fail(SOURCE_PROBLEMS[problem][0], problem, SOURCE_PROBLEMS[problem][1])

/** Signed in, and for changes within the rate limit. Otherwise the answer to send. */
export async function authorize(request: Request, kind: 'read' | 'write'): Promise<AppUser | NextResponse> {
  if (kind === 'write') {
    try {
      const { success } = await checkRateLimit(request, { name: 'projects-write', limit: 60, window: '1 m' })
      if (!success) return fail(429, 'rate_limited', 'Too many changes at once. Saving will work again in a minute.')
    } catch (error) {
      if (!(error instanceof RateLimitUnavailableError)) throw error
      return fail(503, 'unavailable', 'Saving is temporarily unavailable.')
    }
  }
  return await getCurrentAppUser() ?? fail(401, 'sign_in', 'Sign in to save your projects.')
}

export type ProjectRoute = { params: Promise<{ id: string }> }

/** The id from the address, or null if it could not be one. */
export async function projectId({ params }: ProjectRoute): Promise<string | null> {
  const parsed = z.string().uuid().safeParse((await params).id)
  return parsed.success ? parsed.data : null
}

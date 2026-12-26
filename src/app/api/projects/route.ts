import { CreateProjectSchema } from '@/lib/projects/format'
import { authorize, badRequest, fail, limitReached, ok, sourceProblem } from '@/lib/projects/http'
import { readSource } from '@/lib/projects/source'
import { createProject, listProjects } from '@/lib/projects/store'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** The signed-in person's projects, newest change first, without the artwork. */
export async function GET(request: Request) {
  const user = await authorize(request, 'read')
  if (user instanceof Response) return user
  return ok(await listProjects(user.id))
}

export async function POST(request: Request) {
  const user = await authorize(request, 'write')
  if (user instanceof Response) return user

  const body = CreateProjectSchema.safeParse(await request.json().catch(() => null))
  if (!body.success) return badRequest()
  const source = readSource(body.data.source)
  if (!source.ok) return sourceProblem(source.problem)

  const result = await createProject(user.id, { ...body.data, source: source.bytes })
  if (result.status === 'limit') return limitReached(result.limit)
  if (result.status === 'id_taken') return fail(409, 'id_taken', 'This project couldn’t be created. Try again.')
  return ok({ project: result.project }, 201)
}

import { SaveProjectSchema } from '@/lib/projects/format'
import { authorize, badRequest, fail, notFound, ok, projectId, sourceProblem, type ProjectRoute } from '@/lib/projects/http'
import { readSource } from '@/lib/projects/source'
import { deleteProject, getProject, saveProject } from '@/lib/projects/store'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request, context: ProjectRoute) {
  const user = await authorize(request, 'read')
  if (user instanceof Response) return user
  const id = await projectId(context)
  const project = id && await getProject(user.id, id)
  return project ? ok({ project }) : notFound()
}

export async function PATCH(request: Request, context: ProjectRoute) {
  const user = await authorize(request, 'write')
  if (user instanceof Response) return user
  const id = await projectId(context)
  if (!id) return notFound()

  const body = SaveProjectSchema.safeParse(await request.json().catch(() => null))
  if (!body.success) return badRequest()
  const { source: encoded, ...change } = body.data
  const source = encoded === undefined ? null : readSource(encoded)
  if (source && !source.ok) return sourceProblem(source.problem)

  const result = await saveProject(user.id, id, { ...change, source: source?.bytes })
  switch (result.status) {
    case 'saved': return ok({ project: result.project })
    case 'not_found': return notFound()
    case 'conflict':
      return fail(409, 'conflict', 'This project was changed somewhere else.', { revision: result.revision })
    case 'read_only':
      return fail(403, 'read_only', 'This project is over the free limit. You can open and export it, or upgrade to Pro to change it.')
  }
}

export async function DELETE(request: Request, context: ProjectRoute) {
  const user = await authorize(request, 'write')
  if (user instanceof Response) return user
  const id = await projectId(context)
  return id && await deleteProject(user.id, id) ? ok({ ok: true }) : notFound()
}

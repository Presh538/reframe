import { authorize, limitReached, notFound, ok, projectId, type ProjectRoute } from '@/lib/projects/http'
import { restoreProject } from '@/lib/projects/store'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Undoes a delete. */
export async function POST(request: Request, context: ProjectRoute) {
  const user = await authorize(request, 'write')
  if (user instanceof Response) return user
  const id = await projectId(context)
  if (!id) return notFound()

  const result = await restoreProject(user.id, id)
  if (result.status === 'limit') return limitReached(result.limit)
  return result.status === 'saved' ? ok({ project: result.project }) : notFound()
}

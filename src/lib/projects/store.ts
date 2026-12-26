import 'server-only'

import { and, count, desc, eq, gt, inArray, isNotNull, isNull, lt, sql } from 'drizzle-orm'
import { getAccountAccess } from '@/lib/billing/entitlements'
import { getDatabase } from '@/lib/db/client'
import { appUsers, projects } from '@/lib/db/schema'
import {
  FREE_PROJECT_LIMIT,
  PROJECT_RESTORE_DAYS,
  ProjectStateSchema,
  type ProjectDetail,
  type ProjectState,
  type ProjectSummary,
} from './format'

/**
 * Every function takes the owner's id and filters by it, so another person's
 * project is indistinguishable from one that does not exist.
 */

/** Deleted projects kept for each account. Without a cap, making and deleting in a loop would fill the database. */
const MAX_DELETED = 50
const DAY_MS = 24 * 60 * 60 * 1000
const restoreCutoff = () => new Date(Date.now() - PROJECT_RESTORE_DAYS * DAY_MS)

const summaryColumns = {
  id: projects.id,
  name: projects.name,
  revision: projects.revision,
  createdAt: projects.createdAt,
  updatedAt: projects.updatedAt,
}
type SummaryRow = Pick<typeof projects.$inferSelect, keyof typeof summaryColumns>

const toSummary = (row: SummaryRow, editable: boolean): ProjectSummary => ({
  id: row.id,
  name: row.name,
  revision: row.revision,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
  editable,
})

const owned = (userId: string, id: string) =>
  and(eq(projects.id, id), eq(projects.userId, userId), isNull(projects.deletedAt))

/** How many projects the account may change, or null for no limit. */
async function projectLimit(userId: string): Promise<number | null> {
  return (await getAccountAccess(userId)).planKey === 'free' ? FREE_PROJECT_LIMIT : null
}

type Db = Pick<ReturnType<typeof getDatabase>, 'select'>

/**
 * After Pro ends, the most recently changed projects stay editable and the
 * rest can be opened and exported. Changing one keeps it among the recent
 * ones, so the set does not shift while someone works.
 */
async function isEditable(db: Db, userId: string, id: string, limit: number | null): Promise<boolean> {
  if (limit === null) return true
  const recent = await db.select({ id: projects.id }).from(projects)
    .where(and(eq(projects.userId, userId), isNull(projects.deletedAt)))
    .orderBy(desc(projects.updatedAt), desc(projects.id))
    .limit(limit)
  return recent.some(row => row.id === id)
}

export async function listProjects(userId: string): Promise<{ projects: ProjectSummary[]; limit: number | null }> {
  const limit = await projectLimit(userId)
  const rows = await getDatabase().select(summaryColumns).from(projects)
    .where(and(eq(projects.userId, userId), isNull(projects.deletedAt)))
    .orderBy(desc(projects.updatedAt), desc(projects.id))
  return { projects: rows.map((row, index) => toSummary(row, limit === null || index < limit)), limit }
}

export async function getProject(userId: string, id: string): Promise<ProjectDetail | null> {
  const db = getDatabase()
  const [row] = await db.select().from(projects).where(owned(userId, id)).limit(1)
  if (!row) return null
  return {
    ...toSummary(row, await isEditable(db, userId, id, await projectLimit(userId))),
    source: Buffer.from(row.sourceGz).toString('base64'),
    state: ProjectStateSchema.parse(row.state),
  }
}

export type CreateResult =
  | { status: 'saved'; project: ProjectSummary }
  | { status: 'limit'; limit: number }
  | { status: 'id_taken' }

export async function createProject(
  userId: string,
  input: { id: string; name: string; source: Uint8Array; state: ProjectState },
): Promise<CreateResult> {
  const limit = await projectLimit(userId)

  return getDatabase().transaction(async (tx) => {
    // One create at a time per account, or two tabs could both take the last place.
    await tx.select({ id: appUsers.id }).from(appUsers).where(eq(appUsers.id, userId)).for('update')

    const [existing] = await tx.select({ ...summaryColumns, userId: projects.userId, deletedAt: projects.deletedAt })
      .from(projects).where(eq(projects.id, input.id)).limit(1)
    if (existing) {
      // A retry of a create whose answer never arrived.
      if (existing.userId === userId && !existing.deletedAt) {
        return { status: 'saved', project: toSummary(existing, true) }
      }
      return { status: 'id_taken' }
    }

    if (limit !== null && await countProjects(tx, userId) >= limit) return { status: 'limit', limit }

    const [row] = await tx.insert(projects).values({
      id: input.id, userId, name: input.name, sourceGz: input.source, state: input.state,
    }).returning(summaryColumns)
    return { status: 'saved', project: toSummary(row, true) }
  })
}

async function countProjects(db: Db, userId: string): Promise<number> {
  const [row] = await db.select({ total: count() }).from(projects)
    .where(and(eq(projects.userId, userId), isNull(projects.deletedAt)))
  return row.total
}

export type SaveResult =
  | { status: 'saved'; project: ProjectSummary }
  | { status: 'conflict'; revision: number }
  | { status: 'read_only' }
  | { status: 'not_found' }

export async function saveProject(
  userId: string,
  id: string,
  change: { revision: number; name?: string; source?: Uint8Array; state?: ProjectState },
): Promise<SaveResult> {
  const db = getDatabase()
  const [current] = await db.select({ revision: projects.revision }).from(projects).where(owned(userId, id)).limit(1)
  if (!current) return { status: 'not_found' }
  if (!await isEditable(db, userId, id, await projectLimit(userId))) return { status: 'read_only' }

  // The revision is part of the condition, so of two saves made from the same
  // point only the first can land, whatever order they arrive in.
  const [row] = await db.update(projects).set({
    ...(change.name !== undefined && { name: change.name }),
    ...(change.source !== undefined && { sourceGz: change.source }),
    ...(change.state !== undefined && { state: change.state }),
    revision: sql`${projects.revision} + 1`,
    updatedAt: new Date(),
  }).where(and(owned(userId, id), eq(projects.revision, change.revision))).returning(summaryColumns)
  if (row) return { status: 'saved', project: toSummary(row, true) }

  const [latest] = await db.select({ revision: projects.revision }).from(projects).where(owned(userId, id)).limit(1)
  return latest ? { status: 'conflict', revision: latest.revision } : { status: 'not_found' }
}

/** Hides the project. It can be restored until purgeDeletedProjects takes it. */
export async function deleteProject(userId: string, id: string): Promise<boolean> {
  const rows = await getDatabase().update(projects).set({ deletedAt: new Date() })
    .where(owned(userId, id)).returning({ id: projects.id })
  if (!rows.length) return false

  const extra = await getDatabase().select({ id: projects.id }).from(projects)
    .where(and(eq(projects.userId, userId), isNotNull(projects.deletedAt)))
    .orderBy(desc(projects.deletedAt)).offset(MAX_DELETED).limit(100)
  if (extra.length) await getDatabase().delete(projects).where(inArray(projects.id, extra.map(row => row.id)))
  return true
}

export type RestoreResult =
  | { status: 'saved'; project: ProjectSummary }
  | { status: 'limit'; limit: number }
  | { status: 'not_found' }

export async function restoreProject(userId: string, id: string): Promise<RestoreResult> {
  const limit = await projectLimit(userId)

  return getDatabase().transaction(async (tx) => {
    await tx.select({ id: appUsers.id }).from(appUsers).where(eq(appUsers.id, userId)).for('update')

    const deleted = and(
      eq(projects.id, id), eq(projects.userId, userId),
      isNotNull(projects.deletedAt), gt(projects.deletedAt, restoreCutoff()),
    )
    const [found] = await tx.select({ deletedAt: projects.deletedAt }).from(projects).where(deleted).limit(1)
    if (!found) return { status: 'not_found' }
    // Undoing a delete is always fine, also for an account left with more than
    // the limit when Pro ended. Making another project in between is not: then
    // deleting and restoring would be a way around the limit.
    if (limit !== null && await countProjects(tx, userId) >= limit) {
      const [newer] = await tx.select({ id: projects.id }).from(projects).where(and(
        eq(projects.userId, userId), isNull(projects.deletedAt), gt(projects.createdAt, found.deletedAt!),
      )).limit(1)
      if (newer) return { status: 'limit', limit }
    }

    const [row] = await tx.update(projects).set({ deletedAt: null }).where(deleted).returning(summaryColumns)
    return { status: 'saved', project: toSummary(row, await isEditable(tx, userId, id, limit)) }
  })
}

/** Removes projects whose time to be restored is over. Returns how many. */
export async function purgeDeletedProjects(): Promise<number> {
  const rows = await getDatabase().delete(projects)
    .where(and(isNotNull(projects.deletedAt), lt(projects.deletedAt, restoreCutoff())))
    .returning({ id: projects.id })
  return rows.length
}

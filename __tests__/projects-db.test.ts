/** Saved projects, through the routes, on a real PostgreSQL engine in memory. */
jest.mock('server-only', () => ({}))
const mockDb = jest.fn()
const mockUser = jest.fn()
const mockPlan = jest.fn()
const mockVerify = jest.fn()
const mockLimit = jest.fn()
jest.mock('@/lib/db/client', () => ({ getDatabase: () => mockDb() }))
jest.mock('@/lib/auth/current-user', () => ({ getCurrentAppUser: () => mockUser() }))
jest.mock('@/lib/billing/entitlements', () => ({ getAccountAccess: async () => ({ planKey: mockPlan() }) }))
jest.mock('@/lib/rate-limit', () => ({
  checkRateLimit: () => mockLimit(), RateLimitUnavailableError: class extends Error {},
}))
jest.mock('@clerk/nextjs/webhooks', () => ({ verifyWebhook: () => mockVerify() }))
jest.mock('@vercel/blob', () => ({}))
const mockEnd = jest.fn()
jest.mock('@/lib/billing/provider-reconciliation', () => ({ endSubscriptions: (id: string) => mockEnd(id) }))

import { randomUUID } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'
import { PGlite } from '@electric-sql/pglite'
import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/pglite'
import { NextRequest } from 'next/server'
import * as schema from '@/lib/db/schema'
import { purgeDeletedProjects } from '@/lib/projects/store'
import { GET as list, POST as create } from '@/app/api/projects/route'
import { DELETE as remove, GET as open, PATCH as save } from '@/app/api/projects/[id]/route'
import { POST as restore } from '@/app/api/projects/[id]/restore/route'
import { POST as clerkWebhook } from '@/app/api/webhooks/clerk/route'
import { serverSanitize } from '@/lib/share'

jest.setTimeout(30000)
const client = new PGlite()
const db = drizzle(client, { schema })
let ana: string, ben: string

const SVG = '<svg viewBox="0 0 10 10"><text>Day one, on time</text><path d="M0 0L10 10"/></svg>'
const pack = (svg: string) => gzipSync(svg).toString('base64')
const state = {
  version: 1, svgLayers: { groups: 0, paths: 1, shapes: 0, total: 3, hasText: true, viewBox: { width: 10, height: 10 } },
  artworkId: 'abc:def', activePresetId: 'draw-on', customAnimationPlan: null,
  params: { speed: 1, delay: 0, loop: 'loop', direction: 'in', scope: 'all', easing: 'spring' }, format: 'svg', isFragmented: false,
}
const signIn = (id: string | null) => mockUser.mockResolvedValue(id && { id })
const request = (body?: unknown) => new Request('https://reframeo.com/api/projects', {
  method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body ?? {}),
})
const at = (id: string) => ({ params: Promise.resolve({ id }) })
const read = async (response: Response) => ({ status: response.status, body: await response.json() })
const add = async (overrides: Record<string, unknown> = {}) =>
  read(await create(request({ id: randomUUID(), name: 'Logo', source: pack(SVG), state, ...overrides })))
const addId = async (name = 'Logo') => (await add({ name })).body.project.id as string
const names = async () => (await read(await list(request()))).body.projects.map((p: { name: string }) => p.name)

beforeAll(async () => {
  mockDb.mockReturnValue(db)
  for (const file of readdirSync('db/migrations').filter(f => f.endsWith('.sql')).sort()) {
    await client.exec(readFileSync(`db/migrations/${file}`, 'utf8'))
  }
})
beforeEach(async () => {
  await client.exec('TRUNCATE app_user, webhook_event CASCADE')
  ana = randomUUID(); ben = randomUUID()
  await db.insert(schema.appUsers).values([{ id: ana, clerkUserId: 'clerk-ana' }, { id: ben, clerkUserId: 'clerk-ben' }])
  mockPlan.mockReturnValue('free')
  mockLimit.mockResolvedValue({ success: true })
  signIn(ana)
})
afterAll(async () => { await client.close() })

it('gives back exactly what was saved', async () => {
  const id = await addId('  Bakery\u0000 logo ')
  const { status, body } = await read(await open(request(), at(id)))
  expect(status).toBe(200)
  expect(body.project).toMatchObject({ name: 'Bakery  logo', revision: 1, editable: true, state })
  expect(gunzipSync(Buffer.from(body.project.source, 'base64')).toString()).toBe(SVG)
})

it('needs a signed-in person for everything', async () => {
  const id = await addId()
  signIn(null)
  for (const response of [
    await list(request()), await create(request({})), await open(request(), at(id)),
    await save(request({ revision: 1, name: 'x' }), at(id)), await remove(request(), at(id)), await restore(request(), at(id)),
  ]) expect(response.status).toBe(401)
})

it('hides one person’s projects from everyone else', async () => {
  const id = await addId('Private')
  signIn(ben)
  expect(await names()).toEqual([])
  expect((await open(request(), at(id))).status).toBe(404)
  expect((await save(request({ revision: 1, name: 'Taken' }), at(id))).status).toBe(404)
  expect((await remove(request(), at(id))).status).toBe(404)
  expect((await add({ id })).body.code).toBe('id_taken')
  signIn(ana)
  await remove(request(), at(id))
  signIn(ben)
  expect((await restore(request(), at(id))).status).toBe(404)
  signIn(ana)
  expect((await restore(request(), at(id))).status).toBe(200)
  expect(await names()).toEqual(['Private'])
})

it('refuses a save made from an old revision and keeps the newer work', async () => {
  const id = await addId()
  expect((await read(await save(request({ revision: 1, name: 'First tab' }), at(id)))).body.project.revision).toBe(2)
  expect(await read(await save(request({ revision: 1, name: 'Second tab' }), at(id)))).toMatchObject({
    status: 409, body: { code: 'conflict', revision: 2 },
  })
  expect(await names()).toEqual(['First tab'])
})

it('lets only one of two simultaneous saves through', async () => {
  const id = await addId()
  const results = await Promise.all(['a', 'b'].map(name => save(request({ revision: 1, name }), at(id))))
  expect(results.map(r => r.status).sort()).toEqual([200, 409])
})

it('changes only what a save mentions', async () => {
  const id = await addId()
  await save(request({ revision: 1, state: { ...state, activePresetId: 'bounce-in' } }), at(id))
  const { project } = (await read(await open(request(), at(id)))).body
  expect(project).toMatchObject({ name: 'Logo', state: { activePresetId: 'bounce-in' }, source: pack(SVG) })
})

it('does not make a copy when a create is retried', async () => {
  const id = randomUUID()
  expect((await add({ id })).status).toBe(201)
  expect((await add({ id })).status).toBe(201)
  expect(await names()).toHaveLength(1)
})

it('holds free accounts to three projects, even when created together', async () => {
  const results = await Promise.all([1, 2, 3, 4, 5].map(() => add()))
  expect(results.filter(r => r.status === 201)).toHaveLength(3)
  expect(results.find(r => r.status === 403)?.body).toMatchObject({ code: 'project_limit', limit: 3 })
  mockPlan.mockReturnValue('pro')
  expect((await add()).status).toBe(201)
})

it('does not let delete and restore get around the limit', async () => {
  const [first] = [await addId('1'), await addId('2'), await addId('3')]
  await remove(request(), at(first))
  await addId('4')
  expect((await read(await restore(request(), at(first)))).body.code).toBe('project_limit')
})

it('keeps every project readable after Pro ends, and the latest three editable', async () => {
  mockPlan.mockReturnValue('pro')
  const ids: string[] = []
  for (const name of ['1', '2', '3', '4', '5']) ids.push(await addId(name))
  mockPlan.mockReturnValue('free')
  const { projects } = (await read(await list(request()))).body
  expect(projects.map((p: { name: string; editable: boolean }) => [p.name, p.editable]))
    .toEqual([['5', true], ['4', true], ['3', true], ['2', false], ['1', false]])
  expect((await read(await save(request({ revision: 1, name: 'x' }), at(ids[0])))).body.code).toBe('read_only')
  expect((await read(await open(request(), at(ids[0])))).body.project.editable).toBe(false)
  expect((await save(request({ revision: 1, name: '3b' }), at(ids[2]))).status).toBe(200)
  expect((await save(request({ revision: 1, name: '4b' }), at(ids[3]))).status).toBe(200)
})

it('removes deleted projects only once they can no longer be restored', async () => {
  const [recent, old] = [await addId('recent'), await addId('old')]
  await remove(request(), at(recent)); await remove(request(), at(old))
  await client.query(`update project set deleted_at = now() - interval '31 days' where id = $1`, [old])
  expect((await restore(request(), at(old))).status).toBe(404)
  expect(await purgeDeletedProjects()).toBe(1)
  expect((await restore(request(), at(recent))).status).toBe(200)
})

it.each([
  ['a script', pack('<svg><script>alert(1)</script></svg>'), 'unsafe'],
  ['an event handler', pack('<svg><g onclick="alert(1)"/></svg>'), 'unsafe'],
  ['a handler with no space before it', pack('<svg/onload=alert(1)>'), 'unsafe'],
  ['a javascript link', pack('<svg><a href="javascript:alert(1)"/></svg>'), 'unsafe'],
  ['something that is not an SVG', pack('hello'), 'unreadable'],
  ['something that is not compressed', Buffer.from(SVG).toString('base64'), 'unreadable'],
  ['a small file that unpacks to a huge one', pack('<svg>' + ' '.repeat(11 * 1024 * 1024)), 'too_large'],
])('refuses %s', async (_name, source, code) => {
  expect((await add({ source })).body.code).toBe(code)
  expect(await names()).toEqual([])
})

it.each([
  ['a bad id', { id: 'nope' }], ['an empty name', { name: '  ' }], ['no artwork', { source: '' }],
  ['unknown settings', { state: { ...state, format: 'exe' } }],
  ['two animations at once', { state: { ...state, customAnimationPlan: { version: 1, name: 'x', duration: 1, tracks: [
    { targetId: 'rf-node-1', easing: 'ease', keyframes: [{ offset: 0 }, { offset: 1 }] }] } } }],
])('refuses %s', async (_name, overrides) => {
  expect((await add(overrides)).status).toBe(400)
})

it('answers badly formed requests without failing', async () => {
  const id = await addId()
  expect((await create(request('{'))).status).toBe(400)
  expect((await save(request({ revision: 1 }), at(id))).status).toBe(400)
  expect((await open(request(), at('nope'))).status).toBe(404)
  mockLimit.mockResolvedValue({ success: false })
  expect((await create(request({}))).status).toBe(429)
})

it('removes the projects of a deleted account and nobody else’s', async () => {
  await addId('Ana’s')
  signIn(ben)
  await addId('Ben’s')
  process.env.CLERK_WEBHOOK_SIGNING_SECRET = 'test'
  mockVerify.mockResolvedValue({ type: 'user.deleted', data: { id: 'clerk-ana' } })
  const response = await clerkWebhook(new NextRequest('https://reframeo.com/api/webhooks/clerk', {
    method: 'POST', headers: { 'svix-id': 'evt' }, body: '{}',
  }))
  expect(response.status).toBe(200)
  expect((await db.select().from(schema.projects)).map(p => p.name)).toEqual(['Ben’s'])
})

const clerkSends = (id: string, event: object) => {
  process.env.CLERK_WEBHOOK_SIGNING_SECRET = 'test'
  mockVerify.mockResolvedValue(event)
  return clerkWebhook(new NextRequest('https://reframeo.com/api/webhooks/clerk', {
    method: 'POST', headers: { 'svix-id': id }, body: JSON.stringify(event),
  }))
}

it('ends subscriptions with the account, and is sent again when that fails', async () => {
  const gone = { type: 'user.deleted', data: { id: 'clerk-ana' } }
  mockEnd.mockReset().mockRejectedValueOnce(new Error('Polar is down'))
  expect((await clerkSends('evt-end', gone)).status).toBe(500)
  expect((await clerkSends('evt-end', gone)).status).toBe(200)
  expect((await clerkSends('evt-end', gone)).status).toBe(200)
  expect(mockEnd.mock.calls).toEqual([[ana], [ana]])
})

it('keeps no personal details from Clerk events, or after an account is deleted', async () => {
  const details = { id: 'clerk-ana', first_name: 'Ana', last_name: null, primary_email_address_id: 'e', email_addresses: [{ id: 'e', email_address: 'ana@example.com' }] }
  await clerkSends('evt-1', { type: 'user.updated', data: details })
  await clerkSends('evt-2', { type: 'user.deleted', data: { id: 'clerk-ana' } })
  await clerkSends('evt-3', { type: 'user.updated', data: details })
  const [row] = await db.select().from(schema.appUsers).where(eq(schema.appUsers.id, ana))
  expect(row).toMatchObject({ status: 'deleted', primaryEmail: null, displayName: null })
  expect((await db.select().from(schema.webhookEvents)).every(event => event.payload === null)).toBe(true)
})

it('undoes a delete for an account left with more than the free limit', async () => {
  mockPlan.mockReturnValue('pro')
  const ids = [await addId('1'), await addId('2'), await addId('3'), await addId('4'), await addId('5')]
  mockPlan.mockReturnValue('free')
  await remove(request(), at(ids[1]))
  expect((await restore(request(), at(ids[1]))).status).toBe(200)
})

it('keeps a limited number of deleted projects', async () => {
  for (let i = 0; i < 53; i++) await remove(request(), at(await addId(String(i))))
  expect((await db.select().from(schema.projects)).length).toBe(50)
})

it('removes links and outside addresses from shared artwork, however they are written', () => {
  const out = serverSanitize('<svg><a href="https://evil.example"><path d="M0 0"/></a><a/xlink:href="https://evil.example"></a><use href=https://evil.example /><use href="#ok"/></svg>')
  expect(out).not.toMatch(/evil\.example["\s]*>?<\/a|<a|[\s/]href=https/)
  expect(out).toContain('<use href="#ok"/>')
  expect(out).toContain('<path d="M0 0"/>')
})

it('leaves ordinary words alone when it cleans shared artwork', () => {
  expect(serverSanitize(SVG)).toBe(SVG)
  expect(serverSanitize('<svg onload = "alert(1)">')).not.toMatch(/onload/)
})

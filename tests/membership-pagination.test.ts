import { beforeEach, describe, expect, it, vi } from 'vitest'
const fixture = vi.hoisted(() => ({
  user: { uid: 'staff', getIdToken: vi.fn(async (_force: boolean) => 'token') },
  access: 'dev',
  queries: [] as { path: string; constraints: any[] }[],
  docs: new Map<string, any[]>(),
}))
vi.mock('firebase/app', () => ({ initializeApp: () => ({}) }))
vi.mock('firebase/auth', () => ({
  initializeAuth: () => ({
    get currentUser() {
      return fixture.user
    },
  }),
  inMemoryPersistence: {},
  signInWithEmailAndPassword: vi.fn(),
  signOut: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
}))
vi.mock('../src/data/firebase-staff-permissions', () => ({
  readStaffPermissions: async () => ({}),
}))
vi.mock('firebase/firestore/lite', () => ({
  getFirestore: (_app: unknown, name: string) => {
    expect(name).toBe('cerms')
    return {}
  },
  collection: (_db: unknown, ...parts: string[]) => parts.join('/'),
  doc: (_db: unknown, ...parts: string[]) => parts.join('/'),
  where: (field: string, op: string, value: unknown) => ({ type: 'where', field, op, value }),
  and: (...conditions: unknown[]) => ({ type: 'and', conditions }),
  or: (...conditions: unknown[]) => ({ type: 'or', conditions }),
  orderBy: (field: string, direction: string) => ({ type: 'orderBy', field, direction }),
  startAfter: (snapshot: any) => ({ type: 'startAfter', snapshot }),
  limit: (count: number) => ({ type: 'limit', count }),
  query: (path: string, ...constraints: any[]) => ({ path, constraints }),
  getDoc: async (path: string) => ({
    exists: () => true,
    data: () =>
      path.startsWith('users/')
        ? { access: fixture.access, displayName: 'Test Staff' }
        : { access: 'dev' },
  }),
  getDocs: async (q: { path: string; constraints: any[] }) => {
    fixture.queries.push(q)
    const count = q.constraints.find((c) => c.type === 'limit').count
    expect(count).toBeLessThanOrEqual(50)
    const match = (row: any, c: any): boolean =>
      c.type === 'and'
        ? c.conditions.every((v: any) => match(row, v))
        : c.type === 'or'
          ? c.conditions.some((v: any) => match(row, v))
          : c.type !== 'where' || row.data()[c.field] === c.value
    let docs = (fixture.docs.get(q.path) ?? []).filter((row) =>
      q.constraints.every((c) => match(row, c)),
    )
    const cursor = q.constraints.find((c) => c.type === 'startAfter')?.snapshot
    if (cursor) docs = docs.slice(docs.findIndex((d) => d.id === cursor.id) + 1)
    docs = docs.slice(0, count)
    return { docs, size: docs.length, empty: !docs.length }
  },
}))
import { loadMembershipSession } from '../src/data/firebase-membership'
import { refreshWorkstation } from '../src/data/workstation-refresh'
const records = (prefix: string, count: number, fields: Record<string, unknown>) =>
  Array.from({ length: count }, (_, n) => ({
    id: `${prefix}${String(n).padStart(3, '0')}`,
    data: () => ({ ...fields, access: 'dev', name: `Sample ${n}`, id_number: n }),
  }))
beforeEach(() => {
  fixture.user.getIdToken.mockClear()
  fixture.access = 'dev'
  fixture.queries = []
  fixture.docs.clear()
  fixture.docs.set('members', records('m', 105, {}))
  fixture.docs.set('activity', records('v', 105, { memberID: 'm000' }))
  fixture.docs.set('orders', records('o', 65, { customerID: 'm000' }))
})
describe('workstation server refresh', () => {
  it('forces token renewal and retrieves only active rental deadlines across pages', async () => {
    const reader = await loadMembershipSession()
    const rental = { active: true, lockerRoomStatus: [true, 7, 'Locker', '', 0, 1800000123] }
    fixture.docs.set('activity', [
      ...records('no-rental', 50, { active: true }),
      ...records('ending', 1, { ...rental, goingInactive: true }),
      ...records('inactive', 1, { ...rental, active: false }),
      ...records('valid', 1, rental),
    ])
    const { next, times } = await refreshWorkstation(
      reader,
      undefined,
      new AbortController().signal,
    )
    expect(fixture.user.getIdToken).toHaveBeenCalledWith(true)
    expect(next).not.toBe(reader)
    expect(times).toEqual([1800000123000])
    expect(fixture.queries).toHaveLength(2)
    expect(fixture.queries[1]?.constraints).toContainEqual({
      type: 'where',
      field: 'access',
      op: '==',
      value: reader.club,
    })
  })
  it('discards aborted checks and stops before reading rentals if business access changed', async () => {
    const reader = await loadMembershipSession()
    const pending = new AbortController()
    const result = refreshWorkstation(reader, undefined, pending.signal)
    pending.abort()
    await expect(result).rejects.toMatchObject({ name: 'AbortError' })
    fixture.access = 'changed'
    await expect(
      refreshWorkstation(reader, undefined, new AbortController().signal),
    ).rejects.toThrow('Business changed')
    expect(fixture.queries).toHaveLength(0)
  })
})
describe('member and independent history cursors', () => {
  it('reuses only the recent first page and still checks access on every visit', async () => {
    const reader = await loadMembershipSession()
    const recent = { search: '', field: 'name' as const, dnaOnly: false }
    const warm = await reader.list(recent, true)
    expect(await reader.list(recent, true)).toBe(warm)
    expect(fixture.queries).toHaveLength(2) // page plus one-record lookahead
    expect((await reader.list({ ...recent, dnaOnly: true }, true)).members).toHaveLength(0)
    expect((await reader.list({ ...recent, cursor: warm.nextCursor! }, true)).members[0]?.id).toBe(
      'm050',
    )
    fixture.access = 'other'
    await expect(reader.list(recent, true)).rejects.toThrow('club access has changed')
    fixture.access = 'dev'
    fixture.docs.set('members', records('new', 1, {}))
    expect((await reader.list(recent, true)).members[0]?.id).toBe('new000')
    reader.close()
    await expect(reader.list(recent, true)).rejects.toThrow('session has ended')
    fixture.docs.set('members', [])
    const next = await loadMembershipSession()
    expect((await next.list(recent, true)).members).toHaveLength(0)
    next.close()
  })
  it('reads 50 members per page without gaps, duplicates, or a phantom empty page', async () => {
    const reader = await loadMembershipSession(),
      query = { search: '', field: 'name' as const, dnaOnly: false }
    const a = await reader.list(query),
      b = await reader.list({ ...query, cursor: a.nextCursor! }),
      c = await reader.list({ ...query, cursor: b.nextCursor! })
    expect([a.members.length, b.members.length, c.members.length]).toEqual([50, 50, 5])
    expect(c.nextCursor).toBeNull()
    expect(new Set([...a.members, ...b.members, ...c.members].map((m) => m.id)).size).toBe(105)
    fixture.docs.set('members', records('m', 50, {}))
    expect((await reader.list(query)).nextCursor).toBeNull()
  })
  it('keeps visit/order cursors independent and permits revisiting prior pages', async () => {
    const reader = await loadMembershipSession(),
      first = await reader.history('m000')
    expect([first.visits.length, first.orders.length]).toEqual([50, 50])
    const second = await reader.history('m000', {
      visitsCursor: first.visitsNextCursor!,
      ordersCursor: first.ordersNextCursor!,
    })
    expect([second.visits.length, second.orders.length]).toEqual([50, 15])
    expect(second.ordersNextCursor).toBeNull()
    const third = await reader.history('m000', { visitsCursor: second.visitsNextCursor! })
    expect(third.visits).toHaveLength(5)
    expect(third.orders[0]?.id).toBe('o000')
    const previous = await reader.history('m000', { visitsCursor: first.visitsNextCursor! })
    expect(previous.visits[0]?.id).toBe('v050')
  })
  it('rejects cross-member, cross-list, expired and changed-business cursors', async () => {
    const reader = await loadMembershipSession(),
      first = await reader.history('m000')
    await expect(
      reader.history('other', { visitsCursor: first.visitsNextCursor! }),
    ).rejects.toThrow('expired')
    await expect(reader.history('m000', { ordersCursor: first.visitsNextCursor! })).rejects.toThrow(
      'expired',
    )
    await expect(
      reader.list({ search: '', field: 'name', dnaOnly: false, cursor: first.visitsNextCursor! }),
    ).rejects.toThrow('expired')
    fixture.access = 'other'
    await expect(reader.history('m000')).rejects.toThrow('club access has changed')
    fixture.access = 'dev'
    reader.close()
    await expect(reader.history('m000')).rejects.toThrow('session has ended')
  })
})

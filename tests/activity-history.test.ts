import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  activityHistoryRow,
  emptyActivityQuery,
  matchesActivity,
  matchesActivityMember,
  validateActivityQuery,
} from '../src/domain/activity-history'

const mock = vi.hoisted(() => ({
  access: 'dev',
  uid: 'staff',
  rows: [] as any[],
  documents: new Map<string, any>(),
  queries: [] as any[],
  reads: [] as string[],
  pause: false,
  leak: false,
}))
vi.mock('../src/data/firebase-membership', () => ({
  getFirebaseServices: () => ({
    db: {},
    auth: {
      get currentUser() {
        return { uid: mock.uid }
      },
    },
  }),
}))
vi.mock('firebase/firestore/lite', () => ({
  collection: (_db: unknown, path: string) => path,
  doc: (_db: unknown, ...parts: string[]) => parts.join('/'),
  where: (field: string, op: string, value: unknown) => ({ type: 'where', field, op, value }),
  startAfter: (snapshot: any) => ({ type: 'cursor', snapshot }),
  limit: (size: number) => ({ type: 'limit', size }),
  query: (path: string, ...constraints: any[]) => ({ path, constraints }),
  getDoc: async (path: string) => {
    mock.reads.push(path)
    const data = path.startsWith('users/') ? { access: mock.access } : mock.documents.get(path)
    return { id: path.split('/').at(-1), exists: () => !!data, data: () => data }
  },
  getDocs: async (q: any) => {
    mock.queries.push(q)
    if (mock.pause) return new Promise(() => {})
    const size = q.constraints.find((c: any) => c.type === 'limit').size
    expect(size).toBeLessThanOrEqual(50)
    let rows = mock.rows.filter((d) => mock.leak || d.data().access === mock.access)
    const cursor = q.constraints.find((c: any) => c.type === 'cursor')?.snapshot
    if (cursor) rows = rows.slice(rows.findIndex((d) => d.id === cursor.id) + 1)
    rows = rows.slice(0, size)
    return { docs: rows, size: rows.length }
  },
}))
import { createActivityHistory } from '../src/data/firebase-activity-history'
const saved = (n: number, data: Record<string, unknown> = {}) => ({
  id: `v${String(n).padStart(5, '0')}`,
  data: () => ({
    access: 'dev',
    memberID: 'member',
    active: false,
    timeIn: { seconds: 1795000000 },
    lockerRoomStatus: [false, '50', 'Hourly rental', 'hourly', 1795000000, 1795003600],
    ...data,
  }),
})
beforeEach(() => {
  mock.access = 'dev'
  mock.uid = 'staff'
  mock.rows = []
  mock.documents.clear()
  mock.queries = []
  mock.reads = []
  mock.pause = false
  mock.leak = false
  mock.documents.set('members/member', { access: 'dev', name: 'Alex Morgan', id_number: 1001 })
})
describe('historical activity matching', () => {
  it('matches rental text and exact normalized assignment without confusing 50 and 150', () => {
    const row = activityHistoryRow('visit', saved(0).data()),
      q = { ...emptyActivityQuery(), rental: 'Hourly rental', assignment: '#50' }
    expect(matchesActivity(q, row)).toBe(true)
    expect(matchesActivity({ ...q, assignment: '150' }, row)).toBe(false)
    expect(matchesActivity({ ...q, rental: 'daily' }, row)).toBe(false)
    expect(matchesActivity(q, { ...row, rental: 'Hourly rental premium' })).toBe(false)
    expect(matchesActivity({ ...q, rental: 'hourly' }, row)).toBe(true)
    expect(matchesActivity(q, { ...row, assignment: '  #50  ' })).toBe(true)
    expect(matchesActivity({ ...q, assignment: 'L-50' }, row)).toBe(false)
    expect(row).toMatchObject({ rental: 'Hourly rental', assignment: '50', status: 'Ended' })
  })
  it('decodes modern checkout/legacy times, active/ending states, and inclusive local date filters', () => {
    const entered = new Date(2026, 10, 18, 12)
    const row = activityHistoryRow('visit', {
      ...saved(0).data(),
      active: true,
      goingInactive: true,
      timeIn: entered,
      checkedOutAt: new Date(+entered + 3600000),
    })
    expect(row).toMatchObject({
      enteredAt: +entered,
      endedAt: +entered + 3600000,
      status: 'Ending',
    })
    expect(
      matchesActivity({ ...emptyActivityQuery(), from: '2026-11-18', to: '2026-11-18' }, row),
    ).toBe(true)
    expect(matchesActivity({ ...emptyActivityQuery(), status: 'ended' }, row)).toBe(false)
    expect(() => validateActivityQuery({ ...emptyActivityQuery(), from: '2026-02-30' })).toThrow(
      'valid history date',
    )
    expect(() =>
      validateActivityQuery({ ...emptyActivityQuery(), from: '2026-11-19', to: '2026-11-18' }),
    ).toThrow('From date')
    expect(
      matchesActivityMember(
        { ...emptyActivityQuery(), member: 'alex' },
        { ...row, name: 'Alex Morgan' },
      ),
    ).toBe(true)
  })
})
describe('read-only activity history search', () => {
  it('searches beyond loaded batches, returns all matches in 50/50/5 pages, and preserves continuation rows', async () => {
    mock.rows = Array.from({ length: 320 }, (_, n) =>
      saved(n, {
        lockerRoomStatus: [
          true,
          n >= 100 && n < 205 ? '50' : '150',
          'Hourly rental',
          'hourly',
          0,
          0,
        ],
      }),
    )
    const client = createActivityHistory({ uid: 'staff', club: 'dev' }),
      q = { ...emptyActivityQuery(), rental: 'Hourly rental', assignment: '50' },
      signal = new AbortController().signal,
      progress = vi.fn()
    const a = await client.page(q, undefined, signal, progress),
      b = await client.page(q, a.cursor!, signal),
      c = await client.page(q, b.cursor!, signal)
    expect([a.rows.length, b.rows.length, c.rows.length]).toEqual([50, 50, 5])
    expect([...a.rows, ...b.rows, ...c.rows].map((row) => row.id)).toEqual(
      mock.rows.slice(100, 205).map((row) => row.id),
    )
    expect(c.cursor).toBeNull()
    expect(c.scanned).toBe(320)
    expect(a.rows.every((row) => row.name === 'Alex Morgan' && row.number === '1001')).toBe(true)
    expect(
      mock.queries.every(
        (q) =>
          q.path === 'activity' &&
          q.constraints.some(
            (c: any) => c.type === 'where' && c.field === 'access' && c.value === 'dev',
          ),
      ),
    ).toBe(true)
    expect(mock.reads.filter((path) => path === 'members/member')).toHaveLength(1)
    expect(progress).toHaveBeenCalled()
    const retry = await client.page(q, a.cursor!, signal)
    expect(retry.rows.map((r) => r.id)).toEqual(b.rows.map((r) => r.id))
  })
  it('finds a sparse old match and only reports empty after exhausting the saved history', async () => {
    mock.rows = Array.from({ length: 251 }, (_, n) =>
      saved(n, {
        lockerRoomStatus: [true, n === 250 ? '50' : '150', 'Hourly rental', 'hourly', 0, 0],
      }),
    )
    const client = createActivityHistory({ uid: 'staff', club: 'dev' }),
      signal = new AbortController().signal
    const last = await client.page({ ...emptyActivityQuery(), assignment: '50' }, undefined, signal)
    expect(last.rows[0]?.id).toBe('v00250')
    expect(last.scanned).toBe(251)
    expect(last.cursor).toBeNull()
    const none = await client.page(
      { ...emptyActivityQuery(), assignment: 'not-assigned' },
      undefined,
      signal,
    )
    expect(none.rows).toEqual([])
    expect(none.scanned).toBe(251)
  })
  it('uses saved receipt identities when the member no longer exists and keeps unknown members visible', async () => {
    mock.documents.clear()
    mock.rows = [saved(0, { orderId: 'old-sale' }), saved(1, { memberID: 'deleted' })]
    mock.documents.set('system/dev/sales/old-sale', {
      business: 'dev',
      members: [{ id: 'member', name: 'Former Name', number: '42' }],
    })
    const client = createActivityHistory({ uid: 'staff', club: 'dev' }),
      signal = new AbortController().signal
    const result = await client.page(emptyActivityQuery(), undefined, signal)
    expect(result.rows[0]).toMatchObject({ name: 'Former Name', source: 'receipt', number: '42' })
    expect(result.rows[1]).toMatchObject({ name: null, memberId: 'deleted', source: 'unavailable' })
    const partial = await client.page(
      { ...emptyActivityQuery(), member: 'missing name' },
      undefined,
      signal,
    )
    expect(partial.rows).toEqual([])
    expect(partial.unresolvedNames).toBe(1)
    const exactId = await client.page(
      { ...emptyActivityQuery(), member: 'deleted' },
      undefined,
      signal,
    )
    expect(exactId.rows).toHaveLength(1)
  })
  it('rejects changed scopes and stale/filter-mismatched tokens without exposing foreign member data', async () => {
    mock.rows = Array.from({ length: 55 }, (_, n) => saved(n))
    const client = createActivityHistory({ uid: 'staff', club: 'dev' }),
      signal = new AbortController().signal,
      first = await client.page(emptyActivityQuery(), undefined, signal)
    await expect(
      client.page({ ...emptyActivityQuery(), assignment: 'other' }, first.cursor!, signal),
    ).rejects.toThrow('expired')
    mock.access = 'other'
    await expect(client.page(emptyActivityQuery(), first.cursor!, signal)).rejects.toThrow(
      'business access changed',
    )
    mock.access = 'dev'
    mock.leak = true
    mock.rows = [saved(0, { access: 'other', memberName: 'Private foreign name' })]
    await expect(client.page(emptyActivityQuery(), undefined, signal)).rejects.toThrow(
      'current club',
    )
    mock.rows = [saved(0)]
    mock.leak = false
    mock.documents.set('members/member', { access: 'other', name: 'Private foreign name' })
    const rows = await client.page(emptyActivityQuery(), undefined, signal)
    expect(rows.rows[0]?.name).toBeNull()
    client.close()
    await expect(client.page(emptyActivityQuery(), undefined, signal)).rejects.toThrow(
      'Sign in again',
    )
  })
  it('cancels promptly while a database request is pending, and retries without advancing a cursor', async () => {
    mock.rows = Array.from({ length: 105 }, (_, n) => saved(n))
    const client = createActivityHistory({ uid: 'staff', club: 'dev' }),
      first = await client.page(emptyActivityQuery(), undefined, new AbortController().signal)
    const controller = new AbortController()
    mock.pause = true
    const pending = client.page(emptyActivityQuery(), first.cursor!, controller.signal)
    await vi.waitFor(() => expect(mock.queries.length).toBeGreaterThan(2))
    controller.abort()
    await expect(pending).rejects.toThrow()
    mock.pause = false
    const retry = await client.page(
      emptyActivityQuery(),
      first.cursor!,
      new AbortController().signal,
    )
    expect(retry.rows[0]?.id).toBe('v00050')
    expect(retry.rows).toHaveLength(50)
  })
})

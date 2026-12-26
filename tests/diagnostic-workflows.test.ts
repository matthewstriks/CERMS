import { afterEach, beforeEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ getDoc: vi.fn(), fetch: vi.fn() }))
vi.mock('firebase/firestore/lite', () => ({
  doc: (_db: unknown, ...parts: string[]) => parts.join('/'),
  getDoc: mock.getDoc,
  collection: vi.fn(),
  getDocs: vi.fn(),
  query: vi.fn(),
  orderBy: vi.fn(),
  limit: vi.fn(),
  startAfter: vi.fn(),
}))
vi.mock('../src/data/firebase-membership', () => ({
  getFirebaseServices: () => ({
    db: {},
    auth: { currentUser: { uid: 'staff', getIdToken: async () => 'secret-token' } },
  }),
}))
import { createPos } from '../src/data/firebase-pos'
import { startMemberOrder } from '../src/renderer/src/lib/order-start'
import type { MembershipReader } from '../src/data/membership-contracts'
vi.mock('../src/renderer/src/lib/notification-audio', () => ({ requestNotificationSound: vi.fn() }))
import { saveThemePreference } from '../src/data/firebase-theme'
import { setDiagnosticSink, type DiagnosticEvent } from '../src/shared/diagnostics'
import type { SaleRequest } from '../src/domain/pos'
let events: DiagnosticEvent[]
beforeEach(() => {
  events = []
  setDiagnosticSink((event) => events.push(event))
  vi.stubGlobal('fetch', mock.fetch)
  mock.getDoc.mockReset().mockImplementation(async (path: string) => {
    if (path === 'users/staff') return { data: () => ({ access: 'dev' }) }
    throw Object.assign(Error('receipt read failed for private member'), { code: 'unavailable' })
  })
  mock.fetch.mockReset()
})
afterEach(() => {
  vi.unstubAllGlobals()
  setDiagnosticSink(() => {})
})
const request = {
  requestId: '10000000-0000-4000-8000-000000000001',
  customerName: 'Private Customer',
  note: 'Private note',
  pendingMembers: [{ id: 'private-member', draft: {} }],
  rentals: [{ renewalVisitId: 'private-visit' }, {}],
} as SaleRequest

it('distinguishes a confirmed checkout from a subsequent receipt failure and correlates the identical retry', async () => {
  mock.fetch.mockImplementation(
    async () => new Response(JSON.stringify({ result: { saleId: request.requestId } })),
  )
  const pos = createPos({ uid: 'staff', club: 'dev' })
  await expect(pos.complete(request)).rejects.toThrow('receipt read failed')
  await expect(pos.complete(request)).rejects.toThrow('receipt read failed')
  expect(
    events.filter((e) => e.process === 'checkout.commit' && e.phase === 'completed'),
  ).toHaveLength(2)
  expect(
    events
      .filter((e) => e.process === 'checkout.commit')
      .every((e) => e.reference === request.requestId),
  ).toBe(true)
  expect(events.find((e) => e.process === 'pos.receipt' && e.phase === 'failed')?.code).toBe(
    'unavailable',
  )
  expect(events.filter((e) => e.process === 'pos.complete' && e.phase === 'failed')).toHaveLength(2)
  for (const process of [
    'checkout.memberCreationConfirmed',
    'checkout.rentalAdmissionConfirmed',
    'checkout.rentalRenewalConfirmed',
  ]) {
    expect(events.filter((e) => e.process === process)).toHaveLength(2)
  }
  expect(mock.fetch).toHaveBeenCalledTimes(2)
  expect(JSON.stringify(events)).not.toMatch(
    /Private Customer|Private note|secret-token|private member/,
  )
})

it('records a rejected checkout as failed without claiming fulfillment or reading a receipt', async () => {
  mock.fetch.mockResolvedValue(
    new Response(JSON.stringify({ error: { status: 'PERMISSION_DENIED', message: 'Denied' } }), {
      status: 403,
    }),
  )
  await expect(createPos({ uid: 'staff', club: 'dev' }).complete(request)).rejects.toThrow('Denied')
  expect(events.find((e) => e.process === 'checkout.commit' && e.phase === 'failed')?.code).toBe(
    'permission-denied',
  )
  expect(events.some((e) => e.process === 'checkout.commit' && e.phase === 'completed')).toBe(false)
  expect(events.some((e) => e.process === 'pos.receipt')).toBe(false)
  expect(events.some((e) => e.process.endsWith('Confirmed'))).toBe(false)
})

it('logs completed settings only after response validation and preserves failure behavior', async () => {
  mock.fetch.mockResolvedValue(new Response(JSON.stringify({ result: { theme: 'dark' } })))
  await saveThemePreference('staff', 'dark')
  mock.fetch.mockRejectedValue(new TypeError('fetch failed with secret-token'))
  await expect(saveThemePreference('staff', 'light')).rejects.toThrow('fetch failed')
  expect(events.map((e) => e.phase)).toEqual(['started', 'completed', 'started', 'failed'])
  expect(JSON.stringify(events)).not.toContain('secret-token')
})

it('records check-in preparation separately from fulfillment, including cancellation and a blocked pending order', () => {
  const values = new Map<string, string>()
  const location = { hash: '' }
  const confirm = vi.fn(() => false)
  vi.stubGlobal('window', { location, confirm })
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key),
    setItem: (key: string, value: string) => values.set(key, value),
  })
  const reader = { uid: 'staff', club: 'dev' } as MembershipReader
  const order = {
    member: { id: 'private-member', name: 'Private Customer' },
    cart: [],
    rentalsOnly: true,
  }
  expect(startMemberOrder(reader, order)).toBe(true)
  expect(location.hash).toBe('sales')
  expect(events.at(-1)).toMatchObject({ process: 'admissions.prepareCheckIn', phase: 'completed' })
  values.set('cerms.pos.staff.dev', JSON.stringify({ cart: [{}] }))
  expect(startMemberOrder(reader, order)).toBe(false)
  expect(events.at(-1)?.phase).toBe('canceled')
  values.set('cerms.pos.staff.dev', JSON.stringify({ pending: request }))
  expect(() => startMemberOrder(reader, order)).toThrow('pending POS order')
  expect(events.at(-1)?.phase).toBe('failed')
  expect(events.some((e) => e.process.endsWith('Confirmed'))).toBe(false)
  expect(JSON.stringify(events)).not.toMatch(/Private Customer|private-member/)
})

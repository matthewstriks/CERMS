import { describe, it, expect, vi } from 'vitest'
import { createHash as nodeHash } from 'node:crypto'
import { PracticeDatabase } from '../src/data/practice-database'
import { PracticeWorkspace } from '../src/data/practice-workspace'
import {
  courseTabs,
  practiceComplete,
  practiceTasks,
  assignedTrainingTrack,
  type TrainingTrack,
} from '../src/domain/practice-training'
import { practiceReply } from '../src/domain/practice-guide'
import { emptyCashCounts } from '../src/domain/registers'
import { defaultStaffPermissions, ownerUid } from '../src/domain/staff-permissions'
import { productDefaults } from '../src/domain/catalog'
import { emptyMemberDraft } from '../src/domain/member-creation'
import type { SaleRequest } from '../src/domain/pos'
import { createHash, randomInt } from '../src/data/training-crypto'
const id = () => crypto.randomUUID()
function fixture(track: TrainingTrack = 'management') {
  const db = new PracticeDatabase(track),
    workspace = new PracticeWorkspace(db),
    reader = workspace.reader
  const service = (name: string, ...args: any[]) => workspace.resolve(name, [reader, ...args])
  return { db, workspace, reader, service }
}
async function register(f: ReturnType<typeof fixture>) {
  const registerId = id()
  await f.service('createRegisters').open(registerId, { ...emptyCashCounts(), bill20: 5 })
  return registerId
}
function rentalRequest(registerId: string): SaleRequest {
  return {
    business: 'dev',
    registerId,
    requestId: id(),
    taxRateBps: 0,
    customerName: 'Alex Morgan',
    note: '',
    member: { id: 'alex', name: 'Alex Morgan' },
    lines: [
      { productId: 'locker', version: 1, quantity: 1, unitPriceCents: 1800 },
      { productId: 'water', version: 1, quantity: 1, unitPriceCents: 300 },
    ],
    rentals: [{ id: id(), productId: 'locker', memberId: 'alex', assignedRoom: 'L-7' }],
    payments: [{ method: 'cash', amountCents: 2100, receivedCents: 2500, reference: '' }],
    noteAcknowledgements: [{ memberId: 'alex', revision: 0 }],
  }
}
async function membership(f: ReturnType<typeof fixture>, registerId: string) {
  const draft = {
    ...emptyMemberDraft(),
    firstName: 'Morgan',
    lastName: 'Reed',
    birthDate: '1990-01-02',
    phone: '5855550142',
    email: 'morgan@example.test',
    governmentId: 'PRACTICE-MORGAN',
    governmentIdType: 'NY',
    membershipProductId: 'monthly',
  }
  return f.service('createPos').complete({
    business: 'dev',
    registerId,
    requestId: id(),
    taxRateBps: 0,
    customerName: 'Morgan Reed',
    note: '',
    member: { id: id(), name: 'Morgan Reed', draft },
    lines: [{ productId: 'monthly', version: 1, quantity: 1, unitPriceCents: 2000 }],
    payments: [{ method: 'cash', amountCents: 2000, receivedCents: 2000, reference: '' }],
  })
}
describe('live-component practice workspace', () => {
  it('uses actual checkout fulfillment and idempotent retries with exact cash, stock and admission effects', async () => {
    const f = fixture('employee'),
      registerId = await register(f),
      request = rentalRequest(registerId),
      pos = f.service('createPos')
    await Promise.all([pos.complete(request), pos.complete(request)])
    expect(
      f.db.rows('system/dev/sales').filter((r) => r.data.cashierUid === f.reader.uid),
    ).toHaveLength(1)
    expect(f.db.get(`system/dev/registerTotals/${registerId}`)).toMatchObject({
      saleCount: 1,
      expectedCashCents: 12100,
      changeGivenCents: 400,
    })
    expect(f.db.get('system/dev/products/water')).toMatchObject({ inventory: 47, version: 2 })
    expect(f.db.get('members/alex')?.checkedIn).toBe(true)
    expect(
      f.db.rows('activity').filter((r) => r.data.memberID === 'alex')[0]?.data.lockerRoomStatus[1],
    ).toBe('L-7')
    expect(practiceComplete(f.db.state)).toBe(false)
  })
  it('rejects invalid payment and missing rental assignments atomically with the same server rules', async () => {
    const f = fixture(),
      reg = await register(f),
      before = structuredClone(f.db.state)
    const request = rentalRequest(reg)
    request.payments[0]!.amountCents = 1
    await expect(f.service('createPos').complete(request)).rejects.toThrow(/exactly cover/)
    expect(f.db.state).toEqual(before)
    const noRoom = rentalRequest(reg)
    noRoom.rentals![0]!.assignedRoom = ''
    await expect(f.service('createPos').complete(noRoom)).rejects.toThrow()
    expect(f.db.state).toEqual(before)
  })
  it('creates memberships through the real checkout handler and keeps form options and duplicate matches coherent', async () => {
    const f = fixture(),
      reg = await register(f)
    const receipt = await membership(f, reg)
    expect(receipt.memberships[0].action).toBe('new')
    const member = f.workspace.members().find((m) => m.name === 'Morgan Reed')!
    expect(member.membership).toBe('Monthly membership')
    expect(member.dob).toContain('1990')
    expect(f.db.rows('system/dev/memberNumbers')).toHaveLength(1)
    expect(f.db.rows('system/dev/memberIdentities')).toHaveLength(1)
    expect(practiceTasks(f.db.state).find((t) => t.id === 'membership')?.complete).toBe(true)
    expect(
      (await f.service('createCatalog').products(true)).rows.some((p: any) => p.data.membership),
    ).toBe(true)
  })
  it('keeps employee lessons/actions separate and preserves owner-only membership creation', async () => {
    const employee = fixture('employee')
    expect(courseTabs('employee')).not.toContain('products')
    expect(courseTabs('employee')).not.toContain('settings')
    expect(courseTabs('employee')).not.toContain('staff')
    expect(practiceReply('How do I create a product?', 'members', employee.db.state)).toContain(
      'manager/owner course',
    )
    expect(practiceReply('How do I change tax settings?', 'members', employee.db.state)).toContain(
      'manager/owner course',
    )
    expect(assignedTrainingTrack({ uid: 'staff', permissions: defaultStaffPermissions })).toBe(
      'employee',
    )
    expect(assignedTrainingTrack({ uid: ownerUid })).toBe('management')
    await expect(
      employee
        .service('createCatalog')
        .save('products', id(), { ...productDefaults(), name: 'Practice water', cat: 'retail' }, 0),
    ).rejects.toThrow('manager/owner')
    await expect(employee.service('createStaffManager').create({}, id())).rejects.toThrow(
      'manager/owner',
    )
    await expect(employee.db.mark('tour', 'products')).rejects.toThrow('another training course')
    await expect(employee.db.mark('tour', 'members')).rejects.toThrow('Open this tab')
  })
  it('creates only simulated staff logins using the actual account validation, without storing a password', async () => {
    const f = fixture(),
      staff = f.service('createStaffManager'),
      request = id(),
      draft = {
        displayName: 'Taylor Trainer',
        email: 'taylor.training@example.test',
        password: 'Practice-only-12345',
        permissions: { ...defaultStaffPermissions, processSales: true, openRegisters: true },
      }
    const first = await staff.create(draft, request),
      retry = await staff.create(draft, request)
    expect(retry.uid).toBe(first.uid)
    expect(f.db.get(`users/${first.uid}`)).toMatchObject({
      displayName: 'Taylor Trainer',
      access: 'dev',
    })
    expect(JSON.stringify(f.db.state)).not.toContain(draft.password)
    expect(practiceTasks(f.db.state).find((t) => t.id === 'staff')?.complete).toBe(true)
    await expect(staff.create({ ...draft, email: 'real@example.com' }, id())).rejects.toThrow(
      'example.test',
    )
  })
  it('preserves member edit conflicts, catalog selection and identity reservations in practice', async () => {
    const f = fixture(),
      reg = await register(f)
    await membership(f, reg)
    const member = f.workspace.members().find((m) => m.name === 'Morgan Reed')!
    const client = f.service('createMemberManagement'),
      original = await client.load(member.id)
    const product = id()
    await f.service('createCatalog').save(
      'products',
      product,
      {
        ...productDefaults(),
        name: 'Practice annual',
        cat: 'memberships',
        membership: true,
      },
      0,
    )
    const oldKey = f.db.get(`members/${member.id}`)!.identityKey
    const draft = { ...original.draft, governmentId: 'PRACTICE-CHANGED', productId: product }
    await client.save(original, draft)
    await client.save(original, draft) // Identical retry after a successful save.
    expect(f.db.get(`members/${member.id}`)).toMatchObject({
      membership_type: 'Practice annual',
      idnum: 'PRACTICE-CHANGED',
    })
    expect(f.db.get(`system/dev/memberIdentities/${oldKey}`)).toBeUndefined()
    expect(f.db.rows('system/dev/memberIdentities')).toHaveLength(1)
    await expect(client.save(original, { ...draft, firstName: 'Different' })).rejects.toThrow(
      'changed since',
    )
    await expect(client.remove(original)).rejects.toThrow('changed')
    await client.remove(await client.load(member.id))
    expect(f.db.get(`members/${member.id}`)).toBeUndefined()
    expect(f.db.rows('system/dev/memberIdentities')).toHaveLength(0)
    expect(f.db.rows('system/dev/memberNumbers')).toHaveLength(1)
  })
  it('matches register retry behavior and preserves closed counts', async () => {
    const f = fixture('employee'),
      client = f.service('createRegisters'),
      registerId = id()
    const counts = { ...emptyCashCounts(), bill20: 5 }
    await client.open(registerId, counts)
    await client.open(registerId, counts)
    await expect(client.open(registerId, { ...counts, bill20: 6 })).rejects.toThrow(
      'different details',
    )
    await client.close(registerId, counts, 'Counted')
    await client.close(registerId, counts, 'Counted')
    await expect(client.close(registerId, { ...counts, bill20: 6 }, 'Counted')).rejects.toThrow(
      'different values',
    )
    expect((await client.get(registerId)).closingTotalCents).toBe(10000)
  })
  it('evaluates full employee completion only from all reviews and successful saved outcomes', async () => {
    const f = fixture('employee'),
      reg = await register(f),
      pos = f.service('createPos')
    for (const tab of courseTabs('employee')) {
      await f.db.mark('visit', tab)
      await f.db.mark('tour', tab)
    }
    expect(practiceComplete(f.db.state)).toBe(false)
    await f.service('recordMemberView', 'alex')
    await pos.complete(rentalRequest(reg))
    const visit = f.db.rows('activity').find((r) => r.data.memberID === 'alex')!
    await pos.checkOutRental({
      visitId: visit.id,
      expectedRevision: 0,
      expectedExpiresAt: visit.data.lockerRoomStatus[5],
      rentalCompleted: true,
      itemsReturned: true,
    })
    await f
      .service('createRegisters')
      .close(reg, { ...emptyCashCounts(), bill100: 1, bill20: 1, bill1: 1 }, 'Practice closeout')
    expect(practiceTasks(f.db.state).map((t) => [t.id, t.complete])).toEqual([
      ['register', true],
      ['member', true],
      ['rental', true],
      ['checkout', true],
      ['close', true],
    ])
    expect(practiceComplete(f.db.state)).toBe(true)
    await f.db.reset()
    expect(practiceComplete(f.db.state)).toBe(false)
    expect(f.db.rows('system/dev/products')).toHaveLength(6)
  })
  it('requires newly created catalog items and rolls back a failed local save', async () => {
    const f = fixture(),
      catalog = f.service('createCatalog')
    await catalog.save(
      'products',
      id(),
      { ...productDefaults(), name: 'Practice water', cat: 'retail', priceCents: 300 },
      0,
    )
    await catalog.save(
      'products',
      id(),
      {
        ...productDefaults(),
        name: 'Practice monthly',
        cat: 'memberships',
        priceCents: 2000,
        membership: true,
      },
      0,
    )
    await catalog.save(
      'products',
      id(),
      {
        ...productDefaults(),
        name: 'Practice locker',
        cat: 'rentals',
        priceCents: 1800,
        rental: true,
      },
      0,
    )
    expect(
      practiceTasks(f.db.state)
        .filter((t) => t.id.startsWith('product-'))
        .every((t) => t.complete),
    ).toBe(true)
    const broken = new PracticeDatabase('employee', async () => {
      throw Error('Disk full')
    })
    const before = structuredClone(broken.state)
    await expect(
      broken.change((s) => {
        s.documents['members/alex']!.name = 'Changed'
      }),
    ).rejects.toThrow('Disk full')
    expect(broken.state).toEqual(before)
  })
  it('uses the same SHA-256 for browser-side injected handlers and keeps messages in the local sample collection', async () => {
    expect(createHash('sha256').update('practice').digest('hex')).toBe(
      nodeHash('sha256').update('practice').digest('hex'),
    )
    for (let n = 0; n < 10; n++) expect(randomInt(10, 30)).toBeGreaterThanOrEqual(10)
    const remote = vi.spyOn(globalThis, 'fetch').mockRejectedValue(Error('No network'))
    try {
      const f = fixture('employee'),
        client = f.service('createMessaging'),
        contacts = await client.directory()
      expect(contacts.length).toBeGreaterThan(0)
      const { chatId } = await client.start(['practice_colleague'])
      await client.send(chatId, 'Sample handover')
      expect(f.db.rows(`system/dev/staffChats/${chatId}/messages`)).toHaveLength(1)
      expect(remote).not.toHaveBeenCalled()
    } finally {
      remote.mockRestore()
    }
  })
})

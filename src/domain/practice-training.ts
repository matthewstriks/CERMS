import { productDefaults } from './catalog'
import {
  ownerUid,
  allStaffPermissions,
  defaultStaffPermissions,
  type StaffPermissions,
} from './staff-permissions'
import { seedTraining } from './training'
import { emptyCashCounts } from './registers'

export const trainingCourseVersion = 2
export type TrainingTrack = 'employee' | 'management'
export type PracticeDocument = Record<string, any>
export interface PracticeState {
  version: 2
  track: TrainingTrack
  started: number
  revision: number
  visited: string[]
  toured: string[]
  documents: Record<string, PracticeDocument>
  documentVersions?: Record<string, number>
}
export const practiceUid = (track: TrainingTrack) =>
  track === 'management' ? ownerUid : 'practice_employee'
export function assignedTrainingTrack(reader: {
  uid: string
  permissions?: StaffPermissions
}): TrainingTrack {
  const p = reader.permissions
  return reader.uid === ownerUid ||
    p?.manageProducts ||
    p?.editStaffProfiles ||
    p?.closeOtherRegisters
    ? 'management'
    : 'employee'
}
export const courseTabs = (track: TrainingTrack) =>
  track === 'management'
    ? [
        'overview',
        'members',
        'activity',
        'sales',
        'registers',
        'history',
        'reports',
        'messages',
        'products',
        'staff',
        'settings',
        'events',
      ]
    : ['overview', 'members', 'activity', 'sales', 'registers', 'history', 'reports', 'messages']
export const practiceStamp = (now: number) => ({
  seconds: Math.floor(now / 1000),
  nanoseconds: (now % 1000) * 1000000,
  timestampValue: new Date(now).toISOString(),
})
export function seedPractice(track: TrainingTrack, now = Date.now()): PracticeState {
  const old = seedTraining(now),
    documents: PracticeState['documents'] = {},
    uid = practiceUid(track)
  documents['system/dev'] = { businessName: 'Training Club', taxRate: 0 }
  const permission =
    track === 'management'
      ? { ...allStaffPermissions }
      : { ...defaultStaffPermissions, processSales: true }
  for (const [id, name, p] of [
    [uid, 'Trainee', permission],
    ['practice_manager', 'Sample Manager', allStaffPermissions],
    ['practice_colleague', 'Sample Colleague', { ...defaultStaffPermissions, processSales: true }],
  ] as const) {
    documents[`users/${id}`] = {
      uid: id,
      displayName: name,
      email: `${id === ownerUid ? 'owner' : id}@example.test`,
      access: 'dev',
      rank: 'practice',
      version: 'practice',
    }
    documents[`system/dev/staffPermissions/${id}`] = { permissions: p }
  }
  for (const member of old.members)
    documents[`members/${member.id}`] = {
      access: 'dev',
      name: member.name,
      fname: member.name.split(' ')[0],
      lname: member.name.split(' ').slice(1).join(' '),
      mname: '',
      suffix: '',
      id_number: member.number,
      membership_type: member.membership,
      id_expiration: member.expires / 1000,
      dob: '1985-04-10',
      idnum: `PRACTICE-${member.number}`,
      idstate: 'NY',
      phone: '5855550100',
      email: `${member.id}@example.test`,
      dna: member.dna,
      tag: false,
      notes: member.notes,
      waiver_status: false,
      creation_time: practiceStamp(now - 86400000 * 30),
      checkedIn: member.id === 'jordan',
    }
  for (const [id, name] of [
    ['memberships', 'Memberships'],
    ['rentals', 'Rentals'],
    ['retail', 'Retail'],
  ])
    documents[`system/dev/categories/${id}`] = {
      name,
      desc: 'Sample category',
      color: '#2f654b',
      version: 1,
    }
  for (const p of old.products)
    documents[`system/dev/products/${p.id}`] = {
      ...productDefaults(),
      name: p.name,
      desc: 'Sample product',
      cat: p.kind === 'membership' ? 'memberships' : p.kind === 'rental' ? 'rentals' : 'retail',
      priceCents: p.cents,
      inventory: p.stock,
      membership: p.kind === 'membership',
      rental: p.kind === 'rental',
      membershipLengthRaw: 1,
      membershipLengthType: p.id === 'monthly' ? 'month' : 'year',
      rentalLengthRaw: p.id === 'locker' ? 4 : 6,
      rentalLengthType: 'hour',
      favorite: ['water', 'locker'].includes(p.id),
      version: 1,
    }
  documents['activity/sample-visit'] = {
    access: 'dev',
    active: true,
    goingInactive: false,
    memberID: 'jordan',
    memberName: 'Jordan Ellis',
    memberNumber: 1002,
    productId: 'room',
    currIn: true,
    waitlist: false,
    timeIn: practiceStamp(now - 3600000),
    lockerRoomStatus: [
      true,
      'Room 12',
      'Room rental',
      'room',
      Math.floor(now / 1000) - 3600,
      Math.floor(now / 1000) + 7200,
    ],
    notes: 'Sample visit',
    editRevision: 0,
  }
  documents['system/dev/memberVisits/jordan'] = { visitIds: ['sample-visit'], memberId: 'jordan' }
  const counts = { ...emptyCashCounts(), bill20: 5 },
    reg = '10000000-0000-4000-8000-000000000001'
  documents[`system/dev/registers/${reg}`] = {
    schemaVersion: 1,
    status: 'closed',
    ownerUid: 'practice_manager',
    ownerName: 'Sample Manager',
    openingCounts: counts,
    openingTotalCents: 10000,
    openedAt: practiceStamp(now - 86400000),
    closingCounts: counts,
    closingTotalCents: 10000,
    closedAt: practiceStamp(now - 72000000),
    closeNote: 'Sample closeout',
  }
  const sale = '10000000-0000-4000-8000-000000000002'
  documents[`system/dev/sales/${sale}`] = {
    schemaVersion: 1,
    business: 'dev',
    receiptNumber: sale,
    registerId: reg,
    cashierUid: 'practice_manager',
    cashierName: 'Sample Manager',
    customerName: 'Jordan Ellis',
    member: { id: 'jordan', name: 'Jordan Ellis', number: '1002' },
    members: [{ id: 'jordan', name: 'Jordan Ellis', number: '1002' }],
    memberships: [],
    rentals: [],
    note: 'Sample purchase',
    lines: [
      {
        productId: 'room',
        version: 1,
        quantity: 1,
        unitPriceCents: 3500,
        name: 'Room rental',
        subtotalCents: 3500,
        taxCents: 0,
        totalCents: 3500,
        membership: false,
        rental: true,
        payout: false,
      },
    ],
    payments: [
      {
        method: 'card',
        amountCents: 3500,
        receivedCents: 3500,
        reference: '',
        direction: 'in',
        changeCents: 0,
      },
    ],
    subtotalCents: 3500,
    taxCents: 0,
    totalCents: 3500,
    taxRateBps: 0,
    receiptName: 'Training Club',
    receiptAddress: '',
    receiptFooter: 'Sample receipt',
    status: 'completed',
    createdAt: practiceStamp(now - 80000000),
  }
  return {
    version: 2,
    track,
    started: now,
    revision: 0,
    visited: [],
    toured: [],
    documents,
    documentVersions: {},
  }
}
export function practiceTasks(state: PracticeState) {
  const docs = state.documents,
    uid = practiceUid(state.track),
    rows = (path: string): (PracticeDocument & { id: string })[] =>
      Object.entries(docs)
        .filter(([p]) => p.startsWith(path + '/') && !p.slice(path.length + 1).includes('/'))
        .map(([id, d]) => ({ ...d, id: id.split('/').at(-1)! }))
  const registers = rows('system/dev/registers').filter((d) => d.ownerUid === uid),
    sales = rows('system/dev/sales').filter(
      (s) => s.cashierUid === uid && s.status === 'completed' && s.kind !== 'refund',
    )
  const rental = sales.find(
    (s) =>
      s.rentals?.some(
        (r: any) => r.memberId === 'alex' && String(r.assignedRoom).toLowerCase() === 'l-7',
      ) && s.lines.some((l: any) => l.productId === 'water'),
  )
  const created = (kind: string, name: string) =>
    rows('system/dev/products').some(
      (p) =>
        !!docs[`training/createdProducts/${p.id}`] &&
        p.name.toLowerCase() === name &&
        p.priceCents > 0 &&
        p.active &&
        (kind === 'retail' ? !p.rental && !p.membership : p[kind]),
    )
  const tasks = [
    {
      id: 'register',
      tab: 'registers',
      title: 'Start your shift',
      instruction: 'Open your register with five $20 bills ($100.00).',
      complete: registers.some((r) => r.openingTotalCents === 10000),
    },
    {
      id: 'member',
      tab: 'members',
      title: 'Review a member',
      instruction:
        'Find Alex Morgan, open the full member details and review the note before making an order.',
      complete: !!docs['training/viewed/alex'],
    },
    {
      id: 'rental',
      tab: 'members',
      title: 'Check in with a rental and retail item',
      instruction:
        'Use Check in for Alex Morgan. Add Locker rental and Bottled water, assign L-7, record the payment and complete checkout.',
      complete: !!rental,
    },
    {
      id: 'checkout',
      tab: 'activity',
      title: 'End the visit',
      instruction:
        'In Admissions & rentals, check out Alex’s L-7 visit. Confirm the rental is completed and items returned.',
      complete:
        !!rental &&
        rental.rentals.some(() =>
          Object.values(docs).some(
            (v) =>
              v.orderId === rental.id &&
              v.memberID === 'alex' &&
              v.lockerRoomStatus?.[1]?.toLowerCase() === 'l-7' &&
              v.active === false,
          ),
        ),
    },
    {
      id: 'close',
      tab: 'registers',
      title: 'Reconcile your drawer',
      instruction:
        'After your orders, enter denomination counts equal to expected cash and close your register with no difference.',
      complete:
        !registers.some((r) => r.status === 'open') &&
        registers.some(
          (r) =>
            r.status === 'closed' &&
            sales.some((s) => s.registerId === r.id) &&
            r.closingTotalCents ===
              (docs[`system/dev/registerTotals/${r.id}`]?.expectedCashCents ?? r.openingTotalCents),
        ),
    },
  ]
  if (state.track === 'management')
    tasks.splice(
      tasks.length - 1,
      0,
      {
        id: 'membership',
        tab: 'members',
        title: 'Create a new membership',
        instruction:
          'Use the full Create membership form for Morgan Reed, choose Monthly membership and complete its linked checkout. Use invented identity/contact details.',
        complete: sales.some((s) =>
          s.memberships?.some(
            (m: any) =>
              m.action === 'new' &&
              docs[`members/${m.memberId}`]?.name?.toLowerCase() === 'morgan reed',
          ),
        ),
      },
      ...(['retail', 'membership', 'rental'] as const).map((kind) => ({
        id: `product-${kind}`,
        tab: 'products',
        title: `Create a ${kind === 'retail' ? 'product' : kind}`,
        instruction: `Create an active ${kind} named “Practice ${kind === 'retail' ? 'water' : kind === 'membership' ? 'monthly' : 'locker'}” with a price above $0. For memberships/rentals set the corresponding option and duration.`,
        complete: created(
          kind,
          `practice ${kind === 'retail' ? 'water' : kind === 'membership' ? 'monthly' : 'locker'}`,
        ),
      })),
      {
        id: 'staff',
        tab: 'staff',
        title: 'Add a staff account',
        instruction:
          'Create Taylor Trainer with taylor.training@example.test and a made-up 12-character-or-longer password. Enable Use point of sale and Open a register. This creates a practice login record only; live account creation requires the owner.',
        complete: rows('users').some(
          (s) =>
            s.displayName === 'Taylor Trainer' &&
            s.uid.startsWith('cerms5_') &&
            s.email === 'taylor.training@example.test' &&
            docs[`system/dev/staffPermissions/${s.uid}`]?.permissions?.processSales === true &&
            docs[`system/dev/staffPermissions/${s.uid}`]?.permissions?.openRegisters === true,
        ),
      },
    )
  const work = tasks.filter((t) => !['close'].includes(t.id)).every((t) => t.complete)
  tasks.find((t) => t.id === 'close')!.complete &&= work
  return tasks
}
export function practiceComplete(value: unknown): boolean {
  try {
    const s = value as PracticeState
    return (
      s.version === 2 &&
      ['employee', 'management'].includes(s.track) &&
      courseTabs(s.track).every((t) => s.toured.includes(t) && s.visited.includes(t)) &&
      practiceTasks(s).every((t) => t.complete)
    )
  } catch {
    return false
  }
}

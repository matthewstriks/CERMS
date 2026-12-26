/** Synthetic training domain. Deliberately imports no Firebase, desktop or network client. */
export const trainingTabs = [
  'overview',
  'members',
  'activity',
  'sales',
  'registers',
  'products',
  'history',
  'reports',
  'messages',
  'events',
  'staff',
  'settings',
] as const
export type TrainingTab = (typeof trainingTabs)[number]
export interface TrainingMember {
  id: string
  number: number
  name: string
  membership: string
  expires: number
  dna: boolean
  notes: string[]
}
export interface TrainingProduct {
  id: string
  name: string
  kind: 'membership' | 'rental' | 'retail'
  cents: number
  duration: number
  stock: number | null
  active: boolean
}
export interface TrainingVisit {
  id: string
  memberId: string
  product: string
  assignment: string
  expires: number
  inside: boolean
  waitlist: boolean
  active: boolean
  enteredAt?: number
  endedAt?: number
}
export interface TrainingRegister {
  id: string
  owner: string
  opened: number
  opening: number
  cash: number
  card: number
  closed?: number
  counted?: number
}
export interface TrainingSale {
  id: string
  at: number
  memberId?: string
  registerId: string
  lines: { productId: string; name: string; quantity: number; cents: number }[]
  subtotal: number
  tax: number
  total: number
  cash: number
  card: number
  change: number
  createdMember: boolean
}
export interface TrainingState {
  version: 1
  started: number
  members: TrainingMember[]
  products: TrainingProduct[]
  visits: TrainingVisit[]
  registers: TrainingRegister[]
  sales: TrainingSale[]
  visited: TrainingTab[]
  toured: TrainingTab[]
  taxPercent: number
  messages: { from: string; text: string }[]
  role: 'cashier' | 'manager'
  journal: { at: number; process: string }[]
}
export type TrainingAction =
  | { type: 'visit' | 'tour'; tab: TrainingTab }
  | { type: 'openRegister'; cents: number }
  | { type: 'closeRegister'; cents: number }
  | {
      type: 'checkout'
      lines: { productId: string; quantity: number }[]
      memberId?: string
      newMemberName?: string
      assignment: string
      cash: number
      card: number
    }
  | { type: 'visitChange'; id: string; field: 'inside' | 'waitlist' | 'active'; value: boolean }
  | { type: 'note'; memberId: string; text: string }
  | { type: 'product'; id: string; cents: number; stock: number | null; active: boolean }
  | { type: 'message'; text: string }
  | { type: 'settings'; taxPercent: number }
  | { type: 'role'; role: 'cashier' | 'manager' }

const day = 86400000
export function seedTraining(now = Date.now()): TrainingState {
  return {
    version: 1,
    started: now,
    visited: [],
    toured: [],
    taxPercent: 0,
    role: 'cashier',
    journal: [],
    members: [
      {
        id: 'alex',
        number: 1001,
        name: 'Alex Morgan',
        membership: 'Annual membership',
        expires: now + 90 * day,
        dna: false,
        notes: ['Sample record. Ask for a locker near the entrance.'],
      },
      {
        id: 'jordan',
        number: 1002,
        name: 'Jordan Ellis',
        membership: 'Monthly membership',
        expires: now + 15 * day,
        dna: false,
        notes: [],
      },
      {
        id: 'casey',
        number: 1003,
        name: 'Casey Rivera',
        membership: 'Monthly membership',
        expires: now - day,
        dna: false,
        notes: ['Expired sample membership.'],
      },
      {
        id: 'riley',
        number: 1004,
        name: 'Riley Chen',
        membership: 'Annual membership',
        expires: now + 60 * day,
        dna: true,
        notes: ['Do not admit: ask the training manager for guidance.'],
      },
    ],
    products: [
      {
        id: 'monthly',
        name: 'Monthly membership',
        kind: 'membership',
        cents: 2000,
        duration: 30 * day,
        stock: null,
        active: true,
      },
      {
        id: 'annual',
        name: 'Annual membership',
        kind: 'membership',
        cents: 7500,
        duration: 365 * day,
        stock: null,
        active: true,
      },
      {
        id: 'locker',
        name: 'Locker rental',
        kind: 'rental',
        cents: 1800,
        duration: 4 * 3600000,
        stock: null,
        active: true,
      },
      {
        id: 'room',
        name: 'Room rental',
        kind: 'rental',
        cents: 3500,
        duration: 6 * 3600000,
        stock: null,
        active: true,
      },
      {
        id: 'water',
        name: 'Bottled water',
        kind: 'retail',
        cents: 300,
        duration: 0,
        stock: 48,
        active: true,
      },
      {
        id: 'towel',
        name: 'Towel',
        kind: 'retail',
        cents: 500,
        duration: 0,
        stock: 24,
        active: true,
      },
    ],
    visits: [
      {
        id: 'sample-visit',
        memberId: 'jordan',
        product: 'Room rental',
        assignment: 'Room 12',
        expires: now + 2 * 3600000,
        inside: true,
        waitlist: false,
        active: true,
      },
    ],
    registers: [
      {
        id: 'sample-register',
        owner: 'Sample manager',
        opened: now - day,
        opening: 10000,
        cash: 2000,
        card: 3500,
        closed: now - day + 8 * 3600000,
        counted: 12000,
      },
    ],
    sales: [
      {
        id: 'sample-sale',
        at: now - day + 3600000,
        registerId: 'sample-register',
        memberId: 'jordan',
        lines: [{ productId: 'room', name: 'Room rental', quantity: 1, cents: 3500 }],
        subtotal: 3500,
        tax: 0,
        total: 3500,
        cash: 0,
        card: 3500,
        change: 0,
        createdMember: false,
      },
    ],
    messages: [
      {
        from: 'Training manager',
        text: 'Welcome! These are sample conversations. Open the guide to start your tour.',
      },
    ],
  }
}
function assert(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message)
}
function cents(value: number) {
  assert(
    Number.isSafeInteger(value) && value >= 0 && value <= 100000000,
    'Enter a valid nonnegative money amount.',
  )
  return value
}
export function trainingRegister(state: TrainingState) {
  return state.registers.find((r) => r.owner === 'Trainee' && r.closed === undefined)
}
export function trainingQuote(
  state: TrainingState,
  lines: { productId: string; quantity: number }[],
) {
  assert(lines.length > 0 && lines.length <= 50, 'Add at least one product.')
  const seen = new Set<string>()
  const snapshots = lines.map((line) => {
    const product = state.products.find((p) => p.id === line.productId && p.active)
    assert(product && !seen.has(product.id), 'A product is unavailable or duplicated.')
    seen.add(product.id)
    assert(
      Number.isSafeInteger(line.quantity) && line.quantity >= 1 && line.quantity <= 100,
      'Choose a quantity from 1 to 100.',
    )
    assert(
      product.kind === 'retail' || line.quantity === 1,
      'Practice one membership or rental at a time.',
    )
    assert(product.stock === null || product.stock >= line.quantity, 'There is not enough stock.')
    return {
      productId: product.id,
      name: product.name,
      cents: cents(product.cents),
      quantity: line.quantity,
    }
  })
  const subtotal = cents(snapshots.reduce((sum, line) => sum + line.cents * line.quantity, 0))
  const tax = Math.round((subtotal * state.taxPercent) / 100)
  return { lines: snapshots, subtotal, tax, total: cents(subtotal + tax) }
}
/** Pure atomic reducer: a failed validation cannot leave partial fulfillment or balances. */
export function applyTraining(
  source: TrainingState,
  action: TrainingAction,
  now = Date.now(),
): TrainingState {
  const state = structuredClone(source)
  const id = (prefix: string) => `${prefix}-${now}-${state.journal.length}`
  switch (action.type) {
    case 'visit':
    case 'tour': {
      assert(trainingTabs.includes(action.tab), 'Unknown training tab.')
      if (action.type === 'tour')
        assert(state.visited.includes(action.tab), 'Visit this tab before completing its lesson.')
      const list = action.type === 'tour' ? state.toured : state.visited
      if (!list.includes(action.tab)) list.push(action.tab)
      break
    }
    case 'openRegister':
      assert(!trainingRegister(state), 'You already have an open practice register.')
      state.registers.push({
        id: id('register'),
        owner: 'Trainee',
        opened: now,
        opening: cents(action.cents),
        cash: 0,
        card: 0,
      })
      break
    case 'closeRegister': {
      const register = trainingRegister(state)
      assert(register, 'Open a practice register first.')
      register.closed = now
      register.counted = cents(action.cents)
      break
    }
    case 'checkout': {
      const register = trainingRegister(state)
      assert(register, 'Open a practice register before checkout.')
      const quote = trainingQuote(state, action.lines)
      const membership = action.lines.filter(
        (line) => state.products.find((p) => p.id === line.productId)?.kind === 'membership',
      )
      const rentals = action.lines.filter(
        (line) => state.products.find((p) => p.id === line.productId)?.kind === 'rental',
      )
      assert(
        membership.length <= 1 && rentals.length <= 1,
        'Use one membership and one rental per practice order.',
      )
      let member = state.members.find((m) => m.id === action.memberId)
      assert(!action.memberId || member, 'Select an existing practice member.')
      assert(
        !(member && action.newMemberName?.trim()),
        'Choose an existing member or a new membership.',
      )
      let createdMember = false
      if (action.newMemberName?.trim()) {
        const name = action.newMemberName.trim()
        assert(
          name.length >= 3 && name.length <= 80 && membership.length === 1,
          'Enter a sample full name and add a membership product.',
        )
        assert(
          !state.members.some((m) => m.name.toLowerCase() === name.toLowerCase()),
          'This sample member already exists. Select their record.',
        )
        member = {
          id: id('member'),
          name,
          number: Math.max(...state.members.map((m) => m.number)) + 1,
          membership: '',
          expires: now,
          dna: false,
          notes: [],
        }
        state.members.push(member)
        createdMember = true
      }
      assert(
        !membership.length || member,
        'Link a member or enter new member details for a membership.',
      )
      assert(
        !member?.dna,
        'Do not admit: this member cannot complete an admission order. Ask a manager.',
      )
      for (const line of membership) {
        const product = state.products.find((p) => p.id === line.productId)!
        member!.membership = product.name
        member!.expires = Math.max(member!.expires, now) + product.duration
      }
      if (rentals.length) {
        assert(
          member && member.expires > now,
          'A rental requires an active membership. Add a membership to renew an expired member.',
        )
        assert(
          !state.visits.some((v) => v.memberId === member.id && v.active),
          'This member already has an active rental.',
        )
        assert(
          action.assignment.trim().length > 0 && action.assignment.trim().length <= 80,
          'Enter the Assigned Room/Number.',
        )
        const product = state.products.find((p) => p.id === rentals[0]!.productId)!
        state.visits.push({
          id: id('visit'),
          enteredAt: now,
          memberId: member.id,
          product: product.name,
          assignment: action.assignment.trim(),
          expires: now + product.duration,
          inside: true,
          waitlist: false,
          active: true,
        })
      }
      const cash = cents(action.cash),
        card = cents(action.card)
      assert(
        card <= quote.total && cash + card >= quote.total,
        'Cash and recorded card payment must cover the order.',
      )
      assert(cash > 0 || card === quote.total, 'Record the payment amount.')
      const change = cash + card - quote.total,
        netCash = cash - change
      register.cash += netCash
      register.card += card
      for (const line of action.lines) {
        const product = state.products.find((p) => p.id === line.productId)!
        if (product.stock !== null) product.stock -= line.quantity
      }
      state.sales.push({
        id: id('sale'),
        at: now,
        registerId: register.id,
        memberId: member?.id,
        ...quote,
        cash: netCash,
        card,
        change,
        createdMember,
      })
      break
    }
    case 'visitChange': {
      const visit = state.visits.find((v) => v.id === action.id && v.active)
      assert(visit, 'This practice visit is no longer active.')
      visit[action.field] = action.value
      if (action.field === 'active' && !action.value) visit.endedAt = now
      break
    }
    case 'note': {
      const member = state.members.find((m) => m.id === action.memberId)
      assert(member, 'Member not found.')
      assert(
        action.text.trim().length > 0 && action.text.length <= 500,
        'Enter a sample note, up to 500 characters.',
      )
      member.notes.push(action.text.trim())
      break
    }
    case 'product': {
      assert(
        state.role === 'manager',
        'Select the practice manager role in Users & permissions to edit the sample catalog.',
      )
      const product = state.products.find((p) => p.id === action.id)
      assert(product, 'Product not found.')
      assert(
        action.stock === null ||
          (Number.isSafeInteger(action.stock) && action.stock >= 0 && action.stock <= 1000000),
        'Enter a valid stock count.',
      )
      product.cents = cents(action.cents)
      product.stock = product.kind === 'retail' ? action.stock : null
      product.active = action.active
      break
    }
    case 'message':
      assert(
        action.text.trim().length > 0 && action.text.length <= 500,
        'Enter a sample message, up to 500 characters.',
      )
      state.messages.push(
        { from: 'Trainee', text: action.text.trim() },
        {
          from: 'Training manager',
          text: 'Practice message received. In live mode, messages go to the staff conversation you select.',
        },
      )
      break
    case 'settings':
      assert(state.role === 'manager', 'Select the practice manager role to change practice tax.')
      assert(
        Number.isFinite(action.taxPercent) && action.taxPercent >= 0 && action.taxPercent <= 25,
        'Enter a practice tax rate from 0 to 25%.',
      )
      state.taxPercent = action.taxPercent
      break
    case 'role':
      assert(action.role === 'cashier' || action.role === 'manager', 'Unknown practice role.')
      state.role = action.role
      break
  }
  state.journal.push({ at: now, process: `training.${action.type}` })
  state.journal = state.journal.slice(-300)
  return state
}

export function trainingScenarios(state: TrainingState) {
  const opened = state.registers.some((r) => r.owner === 'Trainee' && r.opening === 10000)
  const memberSale = state.sales.some(
    (s) =>
      s.createdMember &&
      state.members.find((m) => m.id === s.memberId)?.name.toLowerCase() === 'morgan reed' &&
      s.lines.some((l) => l.productId === 'monthly') &&
      s.registerId !== 'sample-register',
  )
  const rentalSale = state.sales.some(
    (s) =>
      s.memberId === 'alex' &&
      s.lines.some((l) => l.productId === 'locker') &&
      s.lines.some((l) => l.productId === 'water') &&
      state.visits.some((v) => v.memberId === 'alex' && v.assignment.toLowerCase() === 'l-7') &&
      s.registerId !== 'sample-register',
  )
  const lastOrder = Math.max(...state.sales.filter((s) => s.id !== 'sample-sale').map((s) => s.at))
  const closed = state.registers.some(
    (r) =>
      r.owner === 'Trainee' &&
      r.closed !== undefined &&
      r.closed >= lastOrder &&
      r.counted === r.opening + r.cash &&
      state.sales.some((s) => s.registerId === r.id),
  )
  return [
    {
      id: 'register',
      tab: 'registers' as const,
      title: 'Start your shift',
      instruction: 'Open your practice register with $100.00 in opening cash.',
      complete: opened,
    },
    {
      id: 'membership',
      tab: 'members' as const,
      title: 'Welcome a new member',
      instruction:
        'Create Morgan Reed, choose Monthly membership, and complete the practice checkout. A draft alone does not create the member.',
      complete: memberSale,
    },
    {
      id: 'rental',
      tab: 'members' as const,
      title: 'Admit a member',
      instruction:
        'Find Alex Morgan, start an order, add Locker rental and Bottled water, assign L-7, and complete checkout. Check the visit in Admissions & rentals.',
      complete: rentalSale,
    },
    {
      id: 'close',
      tab: 'registers' as const,
      title: 'Reconcile your drawer',
      instruction:
        'After both orders, count the expected closing cash shown under Registers and close your practice register with no difference.',
      complete: opened && memberSale && rentalSale && closed,
    },
  ]
}

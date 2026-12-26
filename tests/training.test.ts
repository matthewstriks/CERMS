import { describe, expect, it } from 'vitest'
import {
  applyTraining,
  seedTraining,
  trainingQuote,
  trainingRegister,
  trainingScenarios,
  trainingTabs,
  type TrainingAction,
  type TrainingState,
} from '../src/domain/training'
import { trainingLessons, trainingReply } from '../src/domain/training-guide'
import { allowTrainingRequest } from '../src/shared/training-policy'

const now = 1795032000000
const membership: TrainingAction = {
  type: 'checkout',
  lines: [{ productId: 'monthly', quantity: 1 }],
  newMemberName: 'Morgan Reed',
  assignment: '',
  cash: 2500,
  card: 0,
}
const rental: TrainingAction = {
  type: 'checkout',
  lines: [
    { productId: 'locker', quantity: 1 },
    { productId: 'water', quantity: 1 },
  ],
  memberId: 'alex',
  assignment: 'L-7',
  cash: 1000,
  card: 1100,
}
const opened = () =>
  applyTraining(seedTraining(now), { type: 'openRegister', cents: 10000 }, now + 1)
function unchangedAfterFailure(state: TrainingState, action: TrainingAction, error: RegExp) {
  const before = structuredClone(state)
  expect(() => applyTraining(state, action, now + 2)).toThrow(error)
  expect(state).toEqual(before)
}
describe('isolated staff training', () => {
  it('seeds useful, fresh synthetic fixtures and restores a clean database', () => {
    const state = seedTraining(now)
    expect(state.members.some((m) => m.dna)).toBe(true)
    expect(state.members.some((m) => m.expires < now)).toBe(true)
    expect(new Set(state.products.map((p) => p.kind))).toEqual(
      new Set(['membership', 'rental', 'retail']),
    )
    expect(state.visits[0]?.expires).toBeGreaterThan(now)
    expect(trainingScenarios(state).every((s) => !s.complete)).toBe(true)
    const changed = applyTraining(opened(), membership, now + 2)
    expect(changed.members).toHaveLength(state.members.length + 1)
    expect(seedTraining(now)).toEqual(state)
  })
  it('atomically fulfills orders and evaluates all four exercises from saved outcomes', () => {
    let state = opened()
    state = applyTraining(state, membership, now + 2)
    expect(state.members.find((m) => m.name === 'Morgan Reed')?.membership).toBe(
      'Monthly membership',
    )
    expect(state.sales.at(-1)?.change).toBe(500)
    state = applyTraining(state, rental, now + 3)
    expect(state.visits.find((v) => v.memberId === 'alex')).toMatchObject({
      assignment: 'L-7',
      active: true,
      inside: true,
    })
    expect(state.products.find((p) => p.id === 'water')?.stock).toBe(47)
    expect(trainingRegister(state)).toMatchObject({ opening: 10000, cash: 3000, card: 1100 })
    expect(trainingScenarios(state).map((s) => s.complete)).toEqual([true, true, true, false])
    state = applyTraining(state, { type: 'closeRegister', cents: 13000 }, now + 4)
    expect(trainingScenarios(state).every((s) => s.complete)).toBe(true)
    expect(trainingRegister(state)).toBeUndefined()
  })
  it('does not mark drafts, empty register closes, or count discrepancies as completed exercises', () => {
    let state = opened()
    state = applyTraining(state, { type: 'closeRegister', cents: 10000 }, now + 2)
    expect(trainingScenarios(state).map((s) => s.complete)).toEqual([true, false, false, false])
    state = applyTraining(state, { type: 'openRegister', cents: 10000 }, now + 3)
    state = applyTraining(state, membership, now + 4)
    state = applyTraining(state, rental, now + 5)
    state = applyTraining(state, { type: 'closeRegister', cents: 0 }, now + 6)
    expect(trainingScenarios(state).at(-1)?.complete).toBe(false)
  })
  it('requires a register, valid payments, availability and rental assignments without partial changes', () => {
    unchangedAfterFailure(seedTraining(now), membership, /register/)
    const state = opened()
    unchangedAfterFailure(state, { ...membership, cash: 1 }, /cover/)
    unchangedAfterFailure(state, { ...membership, cash: -1 }, /money/)
    unchangedAfterFailure(
      state,
      { ...membership, lines: [{ productId: 'monthly', quantity: 2 }] },
      /one membership/,
    )
    unchangedAfterFailure(state, { ...rental, assignment: '' }, /Assigned Room/)
    unchangedAfterFailure(
      state,
      { ...rental, lines: [{ productId: 'water', quantity: 49 }] },
      /stock/,
    )
    unchangedAfterFailure(state, { ...rental, memberId: 'casey' }, /active membership/)
    unchangedAfterFailure(state, { ...rental, memberId: 'riley' }, /Do not admit/)
    unchangedAfterFailure(state, { ...rental, memberId: 'jordan' }, /active rental/)
    unchangedAfterFailure(state, { ...rental, memberId: 'unknown' }, /existing practice member/)
  })
  it('preserves immutable receipt snapshots and closeouts through later local catalog changes', () => {
    let state = applyTraining(opened(), membership, now + 2)
    state = applyTraining(state, { type: 'closeRegister', cents: 12000 }, now + 3)
    const receipt = structuredClone(state.sales.at(-1)),
      register = structuredClone(state.registers.at(-1))
    unchangedAfterFailure(state, { type: 'closeRegister', cents: 0 }, /register/)
    unchangedAfterFailure(
      state,
      { type: 'product', id: 'monthly', cents: 1, active: true, stock: null },
      /manager/,
    )
    state = applyTraining(state, { type: 'role', role: 'manager' }, now + 4)
    state = applyTraining(
      state,
      { type: 'product', id: 'monthly', cents: 100, active: true, stock: null },
      now + 5,
    )
    expect(state.sales.at(-1)).toEqual(receipt)
    expect(state.registers.at(-1)).toEqual(register)
    state = applyTraining(state, { type: 'settings', taxPercent: 8.25 }, now + 6)
    expect(trainingQuote(state, [{ productId: 'water', quantity: 3 }])).toMatchObject({
      subtotal: 900,
      tax: 74,
      total: 974,
    })
  })
  it('tracks every tab review and provides offline contextual guidance and hints', () => {
    let state = seedTraining(now)
    expect(Object.keys(trainingLessons).sort()).toEqual([...trainingTabs].sort())
    expect(() => applyTraining(state, { type: 'tour', tab: 'overview' }, now)).toThrow(/Visit/)
    for (const tab of trainingTabs) {
      state = applyTraining(state, { type: 'visit', tab }, now)
      state = applyTraining(state, { type: 'tour', tab }, now)
      expect(trainingLessons[tab].text.length).toBeGreaterThan(70)
    }
    expect(state.toured).toHaveLength(trainingTabs.length)
    expect(trainingReply('I need a hint', 'overview', state)).toContain('$100.00')
    expect(trainingReply('Will this change my live permissions?', 'staff', state)).toContain(
      'separate local practice database',
    )
    expect(trainingReply('How do I reset?', 'members', state)).toContain('Reset practice')
    expect(trainingReply('What about rental?', 'sales', state)).toContain(
      trainingLessons.activity.text,
    )
    expect(trainingReply('How do I open a register?', 'members', state)).toContain(
      trainingLessons.registers.text,
    )
    expect(trainingReply('Help with refunds', 'members', state)).toContain('not simulated here')
  })
  it('records sample interactions without putting user text into process metadata', () => {
    let state = seedTraining(now)
    state = applyTraining(state, { type: 'message', text: 'Sample handover' }, now)
    state = applyTraining(state, { type: 'note', memberId: 'alex', text: 'Training note' }, now)
    state = applyTraining(
      state,
      { type: 'visitChange', id: 'sample-visit', field: 'inside', value: false },
      now,
    )
    expect(state.messages.at(-1)?.from).toBe('Training manager')
    expect(state.visits[0]?.inside).toBe(false)
    expect(JSON.stringify(state.journal)).not.toMatch(/Sample handover|Training note/)
  })
})
describe('training session network boundary', () => {
  it('allows bundled training assets and denies all business requests and other entry pages', () => {
    expect(allowTrainingRequest('cerms://app/training.html', 'mainFrame')).toBe(true)
    expect(allowTrainingRequest('cerms://app/assets/training-123.js', 'script')).toBe(true)
    expect(allowTrainingRequest('cerms://app/assets/training-123.css', 'stylesheet')).toBe(true)
    for (const kind of [
      'xhr',
      'fetch',
      'webSocket',
      'subFrame',
      'ping',
      'image',
      'script',
      'other',
    ]) {
      for (const url of [
        'https://firestore.googleapis.com/v1/projects/cerms-7af24/databases/cerms/documents',
        'https://identitytoolkit.googleapis.com/',
        'https://us-central1-cerms-7af24.cloudfunctions.net/completeSale',
        'https://storage.googleapis.com/anything',
        'http://127.0.0.1:11434/api/chat',
      ])
        expect(allowTrainingRequest(url, kind)).toBe(false)
    }
    expect(allowTrainingRequest('cerms://app/index.html', 'mainFrame')).toBe(false)
    expect(allowTrainingRequest('file:///etc/passwd', 'other')).toBe(false)
    expect(allowTrainingRequest('cerms://app/training.html', 'subFrame')).toBe(false)
    expect(
      allowTrainingRequest(
        'http://127.0.0.1:5173/training.html',
        'mainFrame',
        'http://127.0.0.1:5173',
      ),
    ).toBe(true)
    expect(allowTrainingRequest('http://127.0.0.1:5173/api', 'xhr', 'http://127.0.0.1:5173')).toBe(
      false,
    )
    expect(
      allowTrainingRequest('http://localhost:9000/script.js', 'script', 'http://127.0.0.1:5173'),
    ).toBe(false)
  })
})

import { afterEach, describe, it, expect, vi } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { createIncidentOutbox } from '../src/main/incident-outbox'
import { freezeMs, watchWindow } from '../src/main/window-recovery'
import { checkTransaction, recoveryRoute } from '../src/renderer/src/lib/transaction-recovery'
import { noStaffPermissions, ownerUid } from '../src/domain/staff-permissions'
import type { SaleRequest, SaleReceipt } from '../src/domain/pos'
import type { RefundRequest } from '../src/shared/refund-policy'

afterEach(() => {
  vi.useRealTimers()
})
function fixture() {
  vi.useFakeTimers()
  const report = vi.fn(),
    recover = vi.fn()
  const prompt = vi.fn(
    async (_failure: unknown, _signal: AbortSignal): Promise<'wait' | 'recover'> => 'wait',
  )
  const watch = watchWindow({ report, prompt, recover })
  return { watch, report, prompt, recover }
}
describe('native recovery', () => {
  it('ignores short stalls and normal exits, reports a sustained freeze once even after waiting', async () => {
    const { watch, report, prompt } = fixture()
    watch.gone('clean-exit', 0)
    watch.stalled()
    await vi.advanceTimersByTimeAsync(freezeMs - 1)
    watch.responsive()
    await vi.advanceTimersByTimeAsync(5000)
    expect(report).not.toHaveBeenCalled()
    watch.stalled()
    watch.stalled()
    await vi.advanceTimersByTimeAsync(freezeMs + 30000)
    expect(prompt).toHaveBeenCalledTimes(2)
    expect(report).toHaveBeenCalledExactlyOnceWith({
      reason: 'unresponsive',
      exitCode: null,
      seconds: 15,
    })
    watch.dispose()
    await vi.advanceTimersByTimeAsync(31000)
    expect(prompt).toHaveBeenCalledTimes(2)
  })
  it('withdraws obsolete dialogs and ignores stale actions after responsiveness or closure', async () => {
    const { watch, prompt, recover } = fixture()
    let answer!: (value: 'recover') => void
    prompt.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)))
    watch.stalled()
    await vi.advanceTimersByTimeAsync(freezeMs)
    watch.responsive()
    expect(prompt.mock.calls[0]?.[1].aborted).toBe(true)
    answer('recover')
    await Promise.resolve()
    expect(recover).not.toHaveBeenCalled()
  })
  it('reports a crash immediately and cancels a pending stall timer', async () => {
    const { watch, report, prompt, recover } = fixture()
    prompt.mockResolvedValue('recover')
    watch.stalled()
    watch.gone('oom', 7)
    watch.gone('crashed', 8)
    await vi.advanceTimersByTimeAsync(60000)
    expect(report).toHaveBeenCalledExactlyOnceWith({ reason: 'oom', exitCode: 7, seconds: 0 })
    expect(recover).toHaveBeenCalledExactlyOnceWith(false)
  })
  it('keeps offline incident IDs across restart, filters untrusted local files and detects abnormal exit', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'incident-test-'))
    try {
      const build = {
        platform: 'darwin',
        arch: 'arm64',
        version: '5.0.0-alpha.13',
        electron: '40.0.0',
      }
      const post = vi.fn(async (_event: unknown) => true)
      const open = () => createIncidentOutbox(dir, build, post, () => true)
      const first = open()
      expect(first.start()).toBe(false)
      post.mockRejectedValueOnce(Error('offline'))
      first.record({ window: 'assistant', reason: 'crashed', seconds: 0, exitCode: 1 })
      await Promise.resolve()
      const original = post.mock.calls[0]?.[0]
      writeFileSync(
        join(dir, '10000000-0000-4000-8000-000000000001.json'),
        JSON.stringify({ secret: 'private' }),
      )
      const second = open()
      expect(second.start()).toBe(true)
      await vi.waitFor(() => expect(post).toHaveBeenCalledTimes(3))
      expect(post.mock.calls[1]?.[0]).toEqual(original)
      expect(post.mock.calls[2]?.[0]).toMatchObject({ reason: 'unexpected-exit' })
      second.stop()
      const third = open()
      expect(third.start()).toBe(false)
      await third.flush()
      expect(post).toHaveBeenCalledTimes(3)
      third.stop()
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
const scope = { uid: ownerUid, club: 'club', permissions: noStaffPermissions }
const request: SaleRequest = {
  business: 'club',
  registerId: crypto.randomUUID(),
  requestId: crypto.randomUUID(),
  taxRateBps: 0,
  note: '',
  customerName: '',
  lines: [{ productId: 'item', quantity: 1, version: 1, unitPriceCents: 100 }],
  payments: [{ method: 'cash', amountCents: 100, receivedCents: 100, reference: '' }],
}
const refund: RefundRequest = {
  business: 'club',
  registerId: request.registerId,
  requestId: crypto.randomUUID(),
  action: 'refund',
  saleId: request.requestId,
  expectedRevision: 0,
  confirmed: true,
  reason: 'Return',
  lines: [{ index: 0, quantity: 1, restock: false, cancelService: false }],
  payments: [{ method: 'cash', amountCents: 100, reference: '' }],
}
describe('transaction recovery', () => {
  it.each([request, refund])(
    'checks the original identity, actor, register and exact submitted details',
    async (data) => {
      const saved = {
        id: data.requestId,
        receiptNumber: data.requestId,
        registerId: data.registerId,
        business: data.business,
        cashierUid: scope.uid,
        ...('action' in data ? { kind: 'refund', originalSaleId: data.saleId } : {}),
        fingerprint: createHash('sha256').update(JSON.stringify(data)).digest('hex'),
      } as SaleReceipt
      const receipt = vi.fn(async () => saved)
      expect(await checkTransaction({ receipt }, scope, data)).toBe(saved)
      expect(receipt).toHaveBeenCalledWith(data.requestId)
      for (const change of [
        { fingerprint: 'other' },
        { cashierUid: 'other' },
        { business: 'different' },
        { registerId: 'other' },
      ]) {
        receipt.mockResolvedValueOnce({ ...saved, ...change })
        await expect(checkTransaction({ receipt }, scope, data)).rejects.toThrow(
          'different receipt',
        )
      }
    },
  )
  it('only treats a confirmed missing receipt as eligible for manual retry', async () => {
    const receipt = vi.fn(async () => null)
    await expect(
      checkTransaction({ receipt }, { ...scope, club: 'changed' }, request),
    ).rejects.toThrow()
    expect(receipt).not.toHaveBeenCalled()
    receipt.mockRejectedValueOnce(Error('offline'))
    await expect(checkTransaction({ receipt }, scope, request)).rejects.toThrow(
      'Nothing was retried',
    )
    expect(await checkTransaction({ receipt }, scope, request)).toBeNull()
  })
  it('restores only a permitted cart for the current UID and business', () => {
    const storage = {
      getItem: (key: string) =>
        key === 'cerms.pos.' + scope.uid + '.club'
          ? JSON.stringify({ schemaVersion: 1, cart: [{}] })
          : null,
    }
    expect(recoveryRoute(scope, storage)).toBe('sales')
    expect(recoveryRoute({ ...scope, uid: 'second' }, storage)).toBe('overview')
    expect(recoveryRoute({ ...scope, club: 'other' }, storage)).toBe('overview')
  })
})

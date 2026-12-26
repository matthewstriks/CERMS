import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  beginDiagnostic,
  cleanDiagnostic,
  diagnosticFailure,
  diagnosticReport,
  instrumentOperations,
  setDiagnosticSink,
  withDiagnostic,
  type DiagnosticEvent,
} from '../src/shared/diagnostics'
import { createDiagnosticJournal } from '../src/main/diagnostics'

let events: DiagnosticEvent[] = []
let directory: string
beforeEach(() => {
  events = []
  setDiagnosticSink((event) => events.push(event))
  directory = mkdtempSync(join(tmpdir(), 'cerms-diagnostics-'))
})
afterEach(() => {
  setDiagnosticSink(() => {})
  rmSync(directory, { recursive: true, force: true })
  vi.useRealTimers()
})

describe('private process diagnostics', () => {
  it('pairs overlapping operations by ID and preserves results, method this and sync returns', async () => {
    let finish!: () => void
    const waiting = new Promise<void>((resolve) => {
      finish = resolve
    })
    const client = instrumentOperations('registers', {
      value: 7,
      async open() {
        await waiting
        return this.value
      },
      close() {
        return this.value + 1
      },
    })
    const opened = client.open()
    expect(client.close()).toBe(8)
    expect(events.map((e) => e.phase)).toEqual(['started', 'started', 'completed'])
    finish()
    expect(await opened).toBe(7)
    expect(events[0]?.operation).toBe(events[3]?.operation)
    expect(events[1]?.operation).toBe(events[2]?.operation)
    expect(events[0]?.operation).not.toBe(events[1]?.operation)
    expect(events[3]?.durationMs).toBeGreaterThanOrEqual(0)
  })

  it('retains thrown error identity and safe codes while omitting secret arguments, results and error text', async () => {
    const secret = 'Customer Name password=secret Bearer private-token private@example.test'
    const error = Object.assign(new Error(secret), { code: 'PERMISSION_DENIED' })
    error.stack = `Error: ${secret}\n at save (cerms://app/assets/index-fixture.js:123:45)`
    const client = instrumentOperations('members', {
      async save(_draft: unknown) {
        throw error
      },
      get() {
        return { secret }
      },
    })
    await expect(client.save({ secret })).rejects.toBe(error)
    expect(client.get()).toEqual({ secret })
    const log = JSON.stringify(events)
    expect(log).not.toContain(secret)
    expect(log).not.toContain('private-token')
    expect(events.find((e) => e.phase === 'failed')).toMatchObject({
      code: 'permission-denied',
      location: 'index-fixture.js:123:45',
    })
    const hostile = new Proxy(
      {},
      {
        get() {
          throw Error(secret)
        },
      },
    )
    expect(() => diagnosticFailure('renderer.uncaughtError', hostile)).not.toThrow()
    expect(() => cleanDiagnostic(hostile)).not.toThrow()
    expect(cleanDiagnostic(hostile)).toBeNull()
  })

  it('never lets diagnostic storage failures alter work or turn cancellation into success', async () => {
    setDiagnosticSink(() => {
      throw Error('disk full')
    })
    expect(withDiagnostic('settings.save', () => 42)).toBe(42)
    const error = new DOMException('Canceled private input', 'AbortError')
    await expect(
      withDiagnostic('members.load', async () => {
        throw error
      }),
    ).rejects.toBe(error)
    setDiagnosticSink((event) => events.push(event))
    const span = beginDiagnostic('members.load')
    span.finish(error, true)
    span.finish()
    expect(events.map((e) => e.phase)).toEqual(['started', 'canceled'])
  })

  it('reconstructs validated records and rejects forged metadata and unknown error text', () => {
    const span = beginDiagnostic('checkout.commit', '10000000-0000-4000-8000-000000000001')
    span.finish()
    const safe = cleanDiagnostic({
      ...events[0],
      password: 'secret',
      code: 'secret',
      durationMs: -1,
    })
    expect(safe).not.toHaveProperty('password')
    expect(safe).not.toHaveProperty('code')
    expect(safe).not.toHaveProperty('durationMs')
    expect(safe?.reference).toBe('10000000-0000-4000-8000-000000000001')
    expect(cleanDiagnostic({ ...safe, process: 'customer@example.test' })).toBeNull()
    expect(cleanDiagnostic({ ...safe, at: 'not a date' })).toBeNull()
    expect(cleanDiagnostic({ ...safe, phase: 'secret' })).toBeNull()
  })
})

describe('durable bounded support history', () => {
  it('recovers a failed process after restart and keeps chronological events in the existing report limits', () => {
    const path = join(directory, 'process-diagnostics.json')
    const journal = createDiagnosticJournal(path)
    setDiagnosticSink(journal.append)
    for (let i = 0; i < 250; i++) withDiagnostic('registers.open', () => undefined)
    diagnosticFailure(
      'checkout.commit',
      Object.assign(Error('private draft'), { code: 'unavailable' }),
    )
    const recovered = createDiagnosticJournal(path)
    const report = recovered.report()
    const stored = JSON.parse(readFileSync(path, 'utf8')) as DiagnosticEvent[]
    expect(stored).toHaveLength(400)
    expect(stored.at(-1)).toMatchObject({ process: 'checkout.commit', phase: 'failed' })
    expect(report.join('\n')).toContain('code=unavailable')
    expect(report.join('\n')).not.toContain('private draft')
    expect(report.length).toBeLessThanOrEqual(100)
    expect(report.every((line) => line.length <= 2000 && line.length > 0)).toBe(true)
    expect(report.join('\n').split('\n')).toHaveLength(400)
    expect(statSync(path).size).toBeLessThan(512 * 1024)
    if (process.platform !== 'win32') expect(statSync(path).mode & 0o777).toBe(0o600)
  })

  it('batches routine events, expires old history and tolerates corrupt/oversized files', () => {
    vi.useFakeTimers()
    const path = join(directory, 'process-diagnostics.json')
    let journal = createDiagnosticJournal(path)
    setDiagnosticSink(journal.append)
    withDiagnostic('settings.save', () => undefined)
    vi.advanceTimersByTime(251)
    expect(readFileSync(path, 'utf8')).toContain('settings.save')
    vi.advanceTimersByTime(8 * 86400000)
    journal = createDiagnosticJournal(path)
    expect(journal.report()).toEqual([])
    writeFileSync(path, 'invalid json')
    expect(createDiagnosticJournal(path).report()).toEqual([])
    writeFileSync(path, 'x'.repeat(512 * 1024 + 1))
    expect(createDiagnosticJournal(path).report()).toEqual([])
  })

  it('retains in-memory evidence and reports a storage problem when disk IO fails', () => {
    const journal = createDiagnosticJournal(join(directory, 'not-a-directory', 'log.json'))
    writeFileSync(join(directory, 'not-a-directory'), 'file')
    setDiagnosticSink(journal.append)
    diagnosticFailure('registers.close', new Error('not confirmed'))
    expect(journal.report().join('\n')).toContain('could not be saved locally')
    expect(journal.report().join('\n')).toContain('registers.close failed')
    expect(diagnosticReport(events)).toEqual([])
  })
})

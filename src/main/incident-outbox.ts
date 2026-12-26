import { randomUUID } from 'node:crypto'
import {
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  unlinkSync,
  writeFileSync,
  existsSync,
} from 'node:fs'
import { join } from 'node:path'
import { validIncident, type Incident } from '../shared/incident'
import { diagnosticFailure } from '../shared/diagnostics'

type Report = Pick<Incident, 'window' | 'reason' | 'seconds' | 'exitCode'>
export function createIncidentOutbox(
  dir: string,
  build: Pick<Incident, 'version' | 'platform' | 'arch' | 'electron'>,
  post: (event: Incident) => Promise<boolean>,
  canSend: () => boolean,
) {
  const pending = new Map<string, Incident>()
  const marker = join(dir, 'running')
  let running = false
  const file = (id: string) => join(dir, id + '.json')
  const storageError = () => diagnosticFailure('desktop.incidentStorage', undefined)
  function persist(event: Incident) {
    const path = file(event.id)
    try {
      mkdirSync(dir, { recursive: true, mode: 0o700 })
      writeFileSync(path + '.tmp', JSON.stringify(event), { mode: 0o600, flush: true })
      renameSync(path + '.tmp', path)
    } catch {
      storageError()
    }
  }
  async function flush() {
    if (running || !canSend()) return
    running = true
    try {
      for (const [id, event] of pending) {
        if (!canSend()) break
        try {
          if (!(await post(event))) continue
          pending.delete(id)
          if (existsSync(file(id))) unlinkSync(file(id))
        } catch {
          diagnosticFailure('desktop.incidentPending', undefined)
          break
        }
      }
    } finally {
      running = false
    }
  }
  function record(report: Report) {
    const event = { ...build, ...report, id: randomUUID(), at: Date.now() }
    if (!validIncident(event)) {
      storageError()
      return
    }
    pending.set(event.id, event)
    persist(event)
    void flush()
  }
  // A process that dies before will-quit cannot send its own report. The next
  // instance records an unexpected exit without inferring why it stopped.
  function start() {
    let unexpected = false
    try {
      mkdirSync(dir, { recursive: true, mode: 0o700 })
      for (const name of readdirSync(dir)) {
        if (!/^[a-f0-9-]{36}\.json(?:\.tmp)?$/.test(name)) continue
        try {
          const path = join(dir, name)
          const event: unknown = JSON.parse(readFileSync(path, 'utf8'))
          if (validIncident(event) && name.startsWith(event.id + '.')) {
            if (name.endsWith('.tmp')) renameSync(path, file(event.id))
            pending.set(event.id, event)
          }
        } catch {
          storageError()
        }
      }
      unexpected = existsSync(marker)
      writeFileSync(marker, 'started', { mode: 0o600, flush: true })
    } catch {
      storageError()
    }
    if (unexpected)
      record({ window: 'desktop', reason: 'unexpected-exit', exitCode: null, seconds: 0 })
    else void flush()
    return unexpected
  }
  function stop() {
    try {
      if (existsSync(marker)) unlinkSync(marker)
    } catch {
      storageError()
    }
  }
  return { start, stop, record, flush }
}

/** Diagnostics contain process metadata only: never arguments, results or error messages. */
export interface DiagnosticEvent {
  at: string
  run: string
  operation: string
  process: string
  phase: 'started' | 'completed' | 'failed' | 'canceled' | 'info'
  durationMs?: number
  code?: string
  location?: string
  reference?: string
}
export const diagnosticLimit = 400
const processPattern = /^[a-zA-Z][a-zA-Z0-9.-]{0,95}$/
const idPattern = /^[a-zA-Z0-9-]{1,64}$/
const codes = new Set([
  'unknown',
  'exception',
  'network',
  'timeout',
  'canceled',
  'permission-denied',
  'unauthenticated',
  'unavailable',
  'failed-precondition',
  'invalid-argument',
  'already-exists',
  'not-found',
  'resource-exhausted',
  'aborted',
  'internal',
  'auth/invalid-credential',
  'auth/wrong-password',
  'auth/user-not-found',
  'auth/invalid-login-credentials',
  'auth/invalid-email',
  'auth/too-many-requests',
  'auth/user-disabled',
  'auth/network-request-failed',
  'auth/requires-recent-login',
  'auth/email-already-in-use',
  'auth/weak-password',
  'auth/user-token-expired',
  'auth/invalid-user-token',
  'auth/password-does-not-meet-requirements',
  'storage-unavailable',
  'renderer-gone',
  'load-failed',
  'type-error',
])
const run = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
let sequence = 0
let sink: ((event: DiagnosticEvent) => void) | undefined
const recent: DiagnosticEvent[] = []
export function setDiagnosticSink(next: (event: DiagnosticEvent) => void) {
  sink = next
}
/** Reconstruct an allowlisted record instead of serializing caller-owned objects. */
export function cleanDiagnostic(value: unknown): DiagnosticEvent | null {
  try {
    if (!value || typeof value !== 'object') return null
    const e = value as DiagnosticEvent
    if (
      typeof e.at !== 'string' ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(e.at) ||
      !Number.isFinite(Date.parse(e.at)) ||
      typeof e.run !== 'string' ||
      !idPattern.test(e.run) ||
      typeof e.operation !== 'string' ||
      !idPattern.test(e.operation) ||
      typeof e.process !== 'string' ||
      !processPattern.test(e.process) ||
      !['started', 'completed', 'failed', 'canceled', 'info'].includes(e.phase)
    )
      return null
    return {
      at: e.at,
      run: e.run,
      operation: e.operation,
      process: e.process,
      phase: e.phase,
      ...(Number.isSafeInteger(e.durationMs) && e.durationMs! >= 0 && e.durationMs! <= 86400000
        ? { durationMs: e.durationMs }
        : {}),
      ...(typeof e.code === 'string' && codes.has(e.code) ? { code: e.code } : {}),
      ...(typeof e.location === 'string' &&
      /^(?:index|[a-zA-Z0-9_-]{1,64})\.(?:js|mjs|cjs|ts|tsx):\d{1,8}:\d{1,6}$/.test(e.location)
        ? { location: e.location }
        : {}),
      ...(typeof e.reference === 'string' && /^[a-f0-9-]{36}$/.test(e.reference)
        ? { reference: e.reference }
        : {}),
    }
  } catch {
    return null
  }
}
export function diagnosticCode(error: unknown): string {
  try {
    if (!error || typeof error !== 'object') return 'unknown'
    const e = error as { code?: unknown; name?: unknown }
    if (typeof e.code === 'string') {
      const code = e.code.toLowerCase().replaceAll('_', '-')
      if (codes.has(code)) return code
    }
    if (e.name === 'AbortError') return 'canceled'
    if (e.name === 'TimeoutError') return 'timeout'
    if (e.name === 'TypeError') return 'type-error'
    return 'exception'
  } catch {
    return 'unknown'
  }
}
function errorLocation(error: unknown): string | undefined {
  try {
    if (!(error instanceof Error)) return
    // Only the bundle/source basename and position; omit URLs, user directories and stack text.
    return error.stack?.match(
      /(?:\/|\\)([a-zA-Z0-9_-]{1,64}\.(?:js|mjs|cjs|ts|tsx):\d{1,8}:\d{1,6})(?:\)|\s|$)/,
    )?.[1]
  } catch {
    return
  }
}
function emit(event: DiagnosticEvent) {
  try {
    const safe = cleanDiagnostic(event)
    if (!safe) return
    recent.push(safe)
    if (recent.length > diagnosticLimit) recent.shift()
    sink?.(safe)
  } catch {
    /* Logging must never break or change an application operation. */
  }
}
export function diagnosticEvent(process: string, code?: string) {
  emit({
    at: new Date().toISOString(),
    run,
    operation: `${run}-${++sequence}`,
    process,
    phase: 'info',
    ...(code ? { code } : {}),
  })
}
export function diagnosticFailure(process: string, error: unknown) {
  emit({
    at: new Date().toISOString(),
    run,
    operation: `${run}-${++sequence}`,
    process,
    phase: 'failed',
    code: diagnosticCode(error),
    location: errorLocation(error),
  })
}
export function beginDiagnostic(process: string, reference?: string) {
  const operation = `${run}-${++sequence}`,
    started = Date.now()
  emit({ at: new Date().toISOString(), run, operation, process, phase: 'started', reference })
  let ended = false
  return {
    finish(error?: unknown, failed = false) {
      if (ended) return
      ended = true
      const code = failed ? diagnosticCode(error) : undefined
      emit({
        at: new Date().toISOString(),
        run,
        operation,
        process,
        phase: failed ? (code === 'canceled' ? 'canceled' : 'failed') : 'completed',
        durationMs: Math.min(86400000, Math.max(0, Date.now() - started)),
        ...(code ? { code, location: errorLocation(error) } : {}),
        reference,
      })
    },
  }
}
/** Preserves sync returns, thrown error identity, async results and method `this`. */
export function withDiagnostic<T>(process: string, work: () => T, reference?: string): T {
  const operation = beginDiagnostic(process, reference)
  try {
    const result = work()
    if (result instanceof Promise)
      return result.then(
        (value) => {
          operation.finish()
          return value
        },
        (error: unknown) => {
          operation.finish(error, true)
          throw error
        },
      ) as T
    operation.finish()
    return result
  } catch (error) {
    operation.finish(error, true)
    throw error
  }
}
/** Factory boundaries give every service method paired lifecycle events without payload logging.
 * Subscriptions/pure local lookups are instrumented separately at their state transitions. */
export function instrumentOperations<T extends object>(scope: string, client: T): T {
  for (const key of Object.keys(client)) {
    const value = Reflect.get(client, key)
    if (typeof value !== 'function' || key.startsWith('subscribe') || key === 'pending') continue
    Reflect.set(client, key, function (this: unknown, ...args: unknown[]) {
      return withDiagnostic(`${scope}.${key}`, () => Reflect.apply(value, this, args))
    })
  }
  return client
}
export function recentDiagnostics() {
  return recent.slice()
}
/** Fit up to 400 chronological events into the existing support API's 100 x 2,000 contract. */
export function diagnosticReport(events: DiagnosticEvent[]): string[] {
  const rows: string[] = []
  for (const event of events.slice(-diagnosticLimit)) {
    const e = cleanDiagnostic(event)
    if (!e) continue
    const line = `${e.at} [${e.operation}] ${e.process} ${e.phase}${e.durationMs === undefined ? '' : ` ${e.durationMs}ms`}${e.code ? ` code=${e.code}` : ''}${e.location ? ` at=${e.location}` : ''}${e.reference ? ` request=${e.reference}` : ''}`
    const last = rows.at(-1)
    if (last && last.length + line.length + 1 <= 2000) rows[rows.length - 1] = `${last}\n${line}`
    else rows.push(line)
  }
  return rows.slice(-100)
}

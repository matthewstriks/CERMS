import { mkdirSync, readFileSync, statSync, writeFileSync, renameSync } from 'node:fs'
import { dirname } from 'node:path'
import {
  cleanDiagnostic,
  diagnosticLimit,
  diagnosticReport,
  type DiagnosticEvent,
} from '../shared/diagnostics'

const maxAge = 7 * 86400000
/** Bounded, private local history; no remote logging, customer records or credentials. */
export function createDiagnosticJournal(path: string) {
  let entries: DiagnosticEvent[] = []
  let timer: ReturnType<typeof setTimeout> | undefined
  let storageFailed = false
  try {
    if (statSync(path).size <= 512 * 1024) {
      const saved: unknown = JSON.parse(readFileSync(path, 'utf8'))
      if (Array.isArray(saved))
        entries = saved.slice(-diagnosticLimit).flatMap((value) => {
          const event = cleanDiagnostic(value)
          return event &&
            Date.now() - Date.parse(event.at) < maxAge &&
            Date.parse(event.at) <= Date.now()
            ? [event]
            : []
        })
    }
  } catch {
    /* First run or invalid local history: start with an empty bounded journal. */
  }
  function flush() {
    clearTimeout(timer)
    timer = undefined
    try {
      entries = entries.filter((e) => Date.now() - Date.parse(e.at) < maxAge)
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(`${path}.tmp`, JSON.stringify(entries), { mode: 0o600 })
      renameSync(`${path}.tmp`, path)
      storageFailed = false
    } catch {
      storageFailed = true
    }
  }
  return {
    append(value: unknown) {
      const event = cleanDiagnostic(value)
      if (!event) return
      entries.push(event)
      if (entries.length > diagnosticLimit) entries.shift()
      // Persist failures immediately; batch routine steps to keep disk IO out of workflows.
      if (event.phase === 'failed') flush()
      else if (!timer) {
        timer = setTimeout(flush, 250)
        timer.unref()
      }
    },
    report() {
      const rows = diagnosticReport(entries.filter((e) => Date.now() - Date.parse(e.at) < maxAge))
      if (storageFailed)
        rows.unshift(
          'Diagnostic history could not be saved locally; current in-memory events follow.',
        )
      return rows.slice(-100)
    },
    flush,
  }
}

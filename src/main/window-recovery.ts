import { incidentReasons, type Incident } from '../shared/incident'
export const freezeMs = 15000
type Failure = Pick<Incident, 'reason' | 'seconds' | 'exitCode'>

// One timer and one native prompt per affected window. A recovered window
// must never be replaced by a stale dialog answer.
export function watchWindow(options: {
  report: (failure: Failure) => void
  prompt: (failure: Failure, signal: AbortSignal) => Promise<'wait' | 'recover' | 'close'>
  recover: (close: boolean) => void
}) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let prompt: AbortController | undefined
  let frozenAt = 0,
    failed = false,
    disposed = false
  function cancel() {
    clearTimeout(timer)
    prompt?.abort()
    prompt = undefined
  }
  function schedule() {
    timer = setTimeout(
      () =>
        notify(
          {
            reason: 'unresponsive',
            seconds: Math.floor((Date.now() - frozenAt) / 1000),
            exitCode: null,
          },
          false,
        ),
      freezeMs,
    )
  }
  function notify(failure: Failure, repeat: boolean) {
    if (disposed) return
    if (!repeat) options.report(failure)
    const controller = new AbortController()
    prompt = controller
    void options
      .prompt(failure, controller.signal)
      .then((answer) => {
        if (prompt !== controller || disposed) return
        prompt = undefined
        if (answer === 'wait' && !failed) {
          timer = setTimeout(
            () => notify({ ...failure, seconds: Math.floor((Date.now() - frozenAt) / 1000) }, true),
            30000,
          )
          return
        }
        disposed = true
        options.recover(answer === 'close')
      })
      .catch(() => {
        if (prompt === controller && !disposed)
          timer = setTimeout(() => notify(failure, true), 30000)
      })
  }
  return {
    stalled() {
      if (disposed || failed || frozenAt) return
      frozenAt = Date.now()
      schedule()
    },
    responsive() {
      if (failed) return
      frozenAt = 0
      cancel()
    },
    gone(reason: string, exitCode: number | null) {
      if (disposed || failed || reason === 'clean-exit') return
      cancel()
      failed = true
      const known =
        reason === 'memory-eviction'
          ? 'memory-pressure-eviction'
          : (incidentReasons.find((r) => r === reason) ?? 'unknown')
      notify({ reason: known, exitCode, seconds: 0 }, false)
    },
    dispose() {
      disposed = true
      cancel()
    },
  }
}

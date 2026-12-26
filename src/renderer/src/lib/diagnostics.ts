import {
  diagnosticEvent,
  diagnosticFailure,
  diagnosticReport,
  recentDiagnostics,
  setDiagnosticSink,
} from '../../../shared/diagnostics'

export function installRendererDiagnostics() {
  setDiagnosticSink((event) => window.desktop.recordDiagnostic(event))
  const originalError = console.error.bind(console)
  const originalWarn = console.warn.bind(console)
  // Never stringify arbitrary console values: they may contain forms, tokens or cyclic objects.
  console.error = (...args: unknown[]) => {
    diagnosticFailure(
      'renderer.consoleError',
      args.find((value) => value instanceof Error),
    )
    originalError(...args)
  }
  console.warn = (...args: unknown[]) => {
    diagnosticEvent('renderer.consoleWarning')
    originalWarn(...args)
  }
  window.addEventListener('error', (event) =>
    diagnosticFailure('renderer.uncaughtError', event.error),
  )
  window.addEventListener('unhandledrejection', (event) =>
    diagnosticFailure('renderer.unhandledRejection', event.reason),
  )
  window.addEventListener('online', () => diagnosticEvent('connection.online'))
  window.addEventListener('offline', () => diagnosticEvent('connection.offline'))
  Object.defineProperty(window, '__cermsDiagnostics', {
    value: () => diagnosticReport(recentDiagnostics()),
    configurable: false,
  })
  diagnosticEvent('renderer.started')
  diagnosticEvent(navigator.onLine ? 'connection.online' : 'connection.offline')
  // Catch handled validation/errors too, without reading rendered text or input values.
  const seen = new WeakMap<Element, string>()
  const observer = new MutationObserver(() => {
    for (const element of document.querySelectorAll('[role="alert"]')) {
      const text = element.textContent?.trim() ?? ''
      if (!text) {
        seen.delete(element)
        continue
      }
      if (seen.get(element) === text) continue
      seen.set(element, text)
      diagnosticFailure('renderer.visibleError', undefined)
    }
  })
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['role'],
  })
}

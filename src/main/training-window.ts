import { BrowserWindow, session, net } from 'electron'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { rendererAsset } from './security'
import { allowTrainingRequest } from '../shared/training-policy'
import { beginDiagnostic, diagnosticEvent, diagnosticFailure } from '../shared/diagnostics'
import { practiceComplete, type TrainingTrack } from '../domain/practice-training'

let training: BrowserWindow | null = null
let sessionNumber = 0
let currentResult: Promise<{ completed: boolean }> | null = null
export function currentTrainingWindow(): BrowserWindow | null {
  return training && !training.isDestroyed() ? training : null
}
export function isTrainingOpen(): boolean {
  return !!currentTrainingWindow()
}
export async function openTrainingWindow(options: {
  parent: BrowserWindow
  icon: string
  devUrl?: string
  onModeChanged: () => void
  track: TrainingTrack
}): Promise<{ completed: boolean }> {
  if (training && !training.isDestroyed()) {
    training.show()
    training.focus()
    return currentResult ?? { completed: false }
  }
  // An unpersisted partition: never shares live cookies, caches, storage, tokens or service workers.
  const practice = session.fromPartition(`cerms5-training-${++sessionNumber}`)
  practice.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
  practice.setPermissionCheckHandler(() => false)
  practice.on('will-download', (event) => event.preventDefault())
  practice.webRequest.onBeforeRequest((request, callback) =>
    callback({ cancel: !allowTrainingRequest(request.url, request.resourceType, options.devUrl) }),
  )
  practice.protocol.handle('cerms', (request) => {
    const asset = rendererAsset(join(__dirname, '../renderer'), request.url)
    return asset ? net.fetch(pathToFileURL(asset).href) : new Response('Not found', { status: 404 })
  })
  const window = new BrowserWindow({
    width: 1440,
    height: 950,
    minWidth: 1060,
    minHeight: 700,
    title: 'CERMS · Staff training',
    icon: options.icon,
    show: false,
    backgroundColor: '#f4f7f5',
    webPreferences: {
      session: practice,
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
    },
    // Intentionally no preload: the renderer simulation has no privileged desktop/Firebase IPC.
  })
  training = window
  let completed = false
  let finish!: (value: { completed: boolean }) => void
  const result = new Promise<{ completed: boolean }>((resolve) => {
    finish = resolve
  })
  currentResult = result
  options.onModeChanged()
  window.setMenu(null)
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', (event) => event.preventDefault())
  window.webContents.on('will-attach-webview', (event) => event.preventDefault())
  const processes = new Map<string, ReturnType<typeof beginDiagnostic>>()
  window.webContents.on('console-message', (event) => {
    if (event.message === 'cerms.training.completion.request') {
      void window.webContents
        .executeJavaScript('JSON.parse(JSON.stringify(window.__cermsTrainingProof?.() ?? null))')
        .then((proof) => {
          if (proof?.track === options.track && practiceComplete(proof)) {
            completed = true
            diagnosticEvent('training.courseCompleted')
            if (!window.isDestroyed())
              return window.webContents.executeJavaScript(
                "window.dispatchEvent(new Event('cerms:training-recorded'))",
              )
          }
        })
        .catch(() => {})
      return
    }
    const match =
      /^cerms\.training\.(visit|tour|openRegister|closeRegister|checkout|visitChange|note|product|message|settings|role|reset|process)\.(started|completed|failed)$/.exec(
        event.message,
      )
    if (!match) return
    const name = match[1]!,
      phase = match[2]!
    if (phase === 'started') processes.set(name, beginDiagnostic(`training.${name}`))
    else if (processes.has(name)) {
      processes.get(name)!.finish(undefined, phase === 'failed')
      processes.delete(name)
    } else diagnosticEvent(`training.${name}.${phase}`)
  })
  window.once('ready-to-show', () => {
    window.show()
    options.parent.hide()
  })
  const closeWithParent = () => {
    if (!window.isDestroyed()) window.destroy()
  }
  options.parent.once('closed', closeWithParent)
  window.once('closed', () => {
    if (training === window) training = null
    options.onModeChanged()
    options.parent.removeListener('closed', closeWithParent)
    if (!options.parent.isDestroyed()) {
      options.parent.show()
      options.parent.focus()
    }
    void practice.clearStorageData().catch((error) => diagnosticFailure('training.clear', error))
    diagnosticEvent('training.closed')
    if (currentResult === result) currentResult = null
    finish({ completed })
  })
  diagnosticEvent('training.started')
  try {
    const query = `?track=${options.track}`
    if (options.devUrl) await window.loadURL(`${options.devUrl}/training.html${query}`)
    else await window.loadURL(`cerms://app/training.html${query}`)
  } catch (error) {
    window.destroy()
    throw error
  }
  return result
}

import { existsSync, readFileSync, mkdirSync, writeFileSync, renameSync, unlinkSync } from 'node:fs'
import { readFile, writeFile, rename } from 'node:fs/promises'
import { hostname, release } from 'node:os'
import { randomUUID } from 'node:crypto'
import { createInstallationReporter } from './installation-reporting'
import { installationEndpoint } from '../shared/installation-policy'
import { autoUpdater } from 'electron-updater'
import { createUpdateController } from './updates'
import { createDownloadProgress } from './download-progress'
import { announcementService } from './announcements'
import { createServiceStatusMonitor } from './service-status'
import { printReceipt } from './receipt-printing'
import {
  app,
  BrowserWindow,
  Notification,
  powerMonitor,
  ipcMain,
  net,
  protocol,
  session,
  shell,
  Menu,
  clipboard,
  dialog,
} from 'electron'
import { allowSystemSwitchAuthorization } from './system-switch-authorization'
import { setWindowMode } from './window-mode'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { isTrustedRenderer, rendererAsset } from './security'
import { applicationMenu } from './application-menu'
import packageInfo from '../../package.json'
import type {
  AboutInfo,
  AppInfo,
  BugReportContext,
  BugReportFile,
  BugReportPayload,
} from '../shared/desktop'
import { allowFirebaseRequest, isMemberFileUrl } from '../shared/firebase-policy'
import { loginSupportEndpoint } from '../shared/bug-report-policy'
import { supportFileType } from '../shared/support-files'
import { createAiSupport } from './ai-support'
import { createAssistantSetup } from './assistant-setup'
import { prepareOllamaInstaller } from './ollama-installer'
import { createInstallerRequest } from './installer-request'
import { markOllamaInstaller, startInstalledOllama } from './ollama-runtime'
import { validAssistantUser, type AssistantUser } from '../shared/ai-support'
import { createAiConversationOutbox } from './ai-conversation-outbox'
import { aiConversationEndpoint, type AiConversationReason } from '../shared/ai-conversation-policy'
import { createDiagnosticJournal } from './diagnostics'
import { createIncidentOutbox } from './incident-outbox'
import { watchWindow } from './window-recovery'
import type { Incident } from '../shared/incident'
import { createDesktopNotifications } from './desktop-notifications'
import { createWorkstation, recoveryRead } from './workstation'
import { createAssistantAccessReader } from './assistant-access'
import { currentTrainingWindow, isTrainingOpen, openTrainingWindow } from './training-window'
import {
  diagnosticEvent,
  diagnosticFailure,
  setDiagnosticSink,
  withDiagnostic,
} from '../shared/diagnostics'

let banners: ReturnType<typeof createDesktopNotifications>
let workstation: ReturnType<typeof createWorkstation>
// Keep the new app's local profile separate from CERMS 4, including in development.
app.setName('CERMS 5')
app.setPath('userData', join(app.getPath('appData'), 'CERMS-5'))
// Acquire the profile lock before opening the journal, outbox or any windows.
if (app.requestSingleInstanceLock()) {
  void startDesktop().catch((error: unknown) => {
    diagnosticFailure('desktop.startup', error)
    console.error('Unable to start CERMS 5', error)
    app.quit()
  })
} else {
  app.quit()
}
const devUrl = !app.isPackaged ? process.env.ELECTRON_RENDERER_URL : undefined
const announcements = announcementService({
  version: app.getVersion(),
  platform: process.platform,
  request: (input, init) => net.fetch(input instanceof URL ? input.href : input, init),
  open: (url) => shell.openExternal(url),
})
const appIcon = app.isPackaged
  ? join(process.resourcesPath, 'branding/icon.png')
  : join(app.getAppPath(), 'resources/branding/icon.png')
let mainWindow: BrowserWindow | null = null
let newMemberAvailable = false
let newOrderAvailable = false
function refreshCreationMenus() {
  const live =
    !!mainWindow && !mainWindow.isDestroyed() && !isTrainingOpen() && !workstation.blocked()
  const member = Menu.getApplicationMenu()?.getMenuItemById('new-member')
  const order = Menu.getApplicationMenu()?.getMenuItemById('new-order')
  if (member) member.enabled = live && newMemberAvailable
  if (order) order.enabled = live && newOrderAvailable
}
let aboutWindow: BrowserWindow | null = null
let bugReportWindow: BrowserWindow | null = null
let assistantWindow: BrowserWindow | null = null
let assistantUser: AssistantUser | null = null
let aiConversationOutbox: ReturnType<typeof createAiConversationOutbox> | undefined
let guidedSetup: ReturnType<typeof createAssistantSetup> | undefined
let assistantRevision = 0
const downloadProgress = createDownloadProgress(process.platform)
const aiSupport = createAiSupport({
  version: app.getVersion(),
  access: createAssistantAccessReader({
    currentUser: () => assistantUser,
    read: async () => {
      if (!mainWindow || mainWindow.isDestroyed()) throw new Error('Workspace unavailable.')
      return mainWindow.webContents.executeJavaScript(
        'typeof window.__cermsAssistantAccess === "function" ? window.__cermsAssistantAccess() : null',
      )
    },
  }),
  changed: () => publishAssistantState(),
})
function assistantState() {
  const state = aiSupport.state()
  return {
    ...state,
    revision: assistantRevision,
    ...(guidedSetup
      ? {
          setup: guidedSetup.state(),
          busy: guidedSetup.running() ? ('setup' as const) : state.busy,
        }
      : {}),
  }
}
function publishAssistantState() {
  assistantRevision++
  const state = assistantState()
  downloadProgress.assistant(state)
  try {
    aiConversationOutbox?.capture(state.turns, assistantUser)
  } catch {
    state.emailError =
      'This conversation could not be saved for email. Please free disk space and finish the conversation before closing.'
  }
  if (assistantWindow && !assistantWindow.isDestroyed())
    assistantWindow.webContents.send('support-ai:state', state)
  if (mainWindow && !mainWindow.isDestroyed())
    mainWindow.webContents.send('support-ai:state', { ...state, turns: [] })
}
guidedSetup = createAssistantSetup({
  platform: process.platform,
  check: () => aiSupport.check(),
  downloadModel: () => aiSupport.download(banners.completion('model')),
  cancelModel: () => {
    aiSupport.cancel()
  },
  prepareInstaller: (signal, progress) =>
    prepareOllamaInstaller({
      directory: join(app.getPath('userData'), 'assistant-installer'),
      downloaded: banners.completion('installer'),
      platform: process.platform,
      signal,
      progress,
      request: createInstallerRequest((options) => net.request(options)),
    }),
  openInstaller: async (path, signal) => {
    signal.throwIfAborted()
    await markOllamaInstaller(path, process.platform)
    signal.throwIfAborted()
    if (await shell.openPath(path))
      throw new Error('The installer could not open. Choose Retry setup to try again.')
  },
  startOllama: () => startInstalledOllama(process.platform, (path) => shell.openPath(path)),
  changed: publishAssistantState,
})
function finishAiConversation(reason: AiConversationReason) {
  guidedSetup?.cancel()
  aiConversationOutbox?.capture(aiSupport.state().turns, assistantUser)
  const queued = aiConversationOutbox?.finish(reason) ?? false
  aiSupport.reset(queued ? 'Chat finished.' : undefined)
  void aiConversationOutbox?.flush().catch(() => {})
  return assistantState()
}
let bugReportAuth: { token: string; email: string; uid: string; business: string } | null = null
let loginSupport = false
const bugReportEndpoint = 'https://us-central1-cerms-7af24.cloudfunctions.net/submitBugReport'
const bugReportId = /^[a-zA-Z0-9_-]{1,128}$/
const installationPath = join(app.getPath('userData'), 'installation-tracking.json')
const installationReporter = createInstallationReporter({
  enabled: app.isPackaged,
  version: app.getVersion(),
  device: {
    hostname: hostname() || 'Unnamed device',
    platform: process.platform,
    arch: process.arch,
    osRelease: release(),
  },
  read: async () => {
    try {
      return await readFile(installationPath, 'utf8')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        // Exclusive creation keeps one identity even if two app processes sign in together.
        try {
          await writeFile(
            installationPath,
            JSON.stringify({
              schemaVersion: 1,
              installationId: randomUUID(),
              version: app.getVersion(),
              previousVersion: null,
              acknowledged: [],
            }),
            { flag: 'wx', mode: 0o600 },
          )
        } catch (creationError) {
          if ((creationError as NodeJS.ErrnoException).code !== 'EEXIST') throw creationError
        }
        return readFile(installationPath, 'utf8')
      }
      throw error
    }
  },
  write: async (value) => {
    const temporary = installationPath + `.${process.pid}.tmp`
    await writeFile(temporary, value, { mode: 0o600 })
    await rename(temporary, installationPath)
  },
  post: async (token, data) => {
    const response = await net.fetch(installationEndpoint, {
      method: 'POST',
      signal: AbortSignal.timeout(20000),
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ data }),
    })
    const result = (await response.json()) as {
      result?: { status: 'sent' | 'pending' | 'review' }
      error?: { status: string }
    }
    if (!response.ok || result.error)
      throw Object.assign(Error('Installation notification not confirmed'), {
        permanent: ['INVALID_ARGUMENT', 'UNAUTHENTICATED', 'PERMISSION_DENIED'].includes(
          result.error?.status || '',
        ),
      })
    if (!result.result || !['sent', 'pending', 'review'].includes(result.result.status))
      throw Error('Installation notification not confirmed')
    return result.result
  },
})

function aboutInfo(): AboutInfo {
  return {
    version: app.getVersion(),
    electron: process.versions.electron,
    platform: process.platform,
    packaged: app.isPackaged,
    author: packageInfo.author,
  }
}

async function openAssistant(): Promise<void> {
  if (assistantWindow && !assistantWindow.isDestroyed()) {
    if (assistantWindow.isMinimized()) assistantWindow.restore()
    assistantWindow.show()
    assistantWindow.focus()
    return
  }
  const window = new BrowserWindow({
    icon: appIcon,
    width: 780,
    height: 820,
    minWidth: 540,
    minHeight: 620,
    show: false,
    title: 'CERMS Assistant',
    backgroundColor: '#f4f7f5',
    ...(process.platform === 'darwin' ? { titleBarStyle: 'hiddenInset' as const } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  })
  assistantWindow = window
  window.setMenu(null)
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', (event) => event.preventDefault())
  window.webContents.on('will-attach-webview', (event) => event.preventDefault())
  window.once('ready-to-show', () => {
    if (!workstation.blocked()) window.show()
  })
  window.on('close', (event) => {
    try {
      finishAiConversation('window-closed')
    } catch {
      event.preventDefault()
      dialog.showErrorBox(
        'Conversation could not be saved',
        'Free disk space and try closing again. Your chat remains open.',
      )
    }
  })
  window.once('closed', () => {
    if (assistantWindow !== window) return
    assistantWindow = null
    try {
      finishAiConversation('window-closed')
    } catch {
      /* Journal recovers on next launch. */
    }
  })
  try {
    await window.loadURL(
      devUrl ? new URL('assistant.html', devUrl).href : 'cerms://app/assistant.html',
    )
  } catch (error) {
    window.destroy()
    throw error
  }
}

async function openBugReport(
  auth: {
    token: string
    email: string
    uid: string
    business: string
  },
  login = false,
): Promise<void> {
  if (
    (!login &&
      (typeof auth.token !== 'string' ||
        !auth.token ||
        !bugReportId.test(auth.uid) ||
        !bugReportId.test(auth.business))) ||
    typeof auth.email !== 'string' ||
    auth.email.length > 320
  )
    throw new Error('Bug reports require an authenticated staff session.')
  if (
    bugReportWindow &&
    (loginSupport !== login ||
      bugReportAuth?.uid !== auth.uid ||
      bugReportAuth?.business !== auth.business)
  )
    bugReportWindow.destroy()
  loginSupport = login
  bugReportAuth = auth
  if (bugReportWindow && !bugReportWindow.isDestroyed()) {
    if (bugReportWindow.isMinimized()) bugReportWindow.restore()
    bugReportWindow.show()
    bugReportWindow.focus()
    return
  }
  const window = new BrowserWindow({
    icon: appIcon,
    width: 760,
    height: 760,
    minWidth: 620,
    minHeight: 620,
    show: false,
    title: login ? 'Contact support · CERMS' : 'Report a bug · CERMS',
    backgroundColor: '#f5f6f8',
    ...(process.platform === 'darwin' ? { titleBarStyle: 'hiddenInset' as const } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  })
  bugReportWindow = window
  window.setMenu(null)
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', (event) => event.preventDefault())
  window.webContents.on('will-attach-webview', (event) => event.preventDefault())
  window.once('ready-to-show', () => {
    if (!workstation.blocked()) window.show()
  })
  window.once('closed', () => {
    if (bugReportWindow === window) {
      bugReportWindow = null
      bugReportAuth = null
    }
  })
  try {
    if (devUrl) await window.loadURL(new URL('bug-report.html', devUrl).href)
    else await window.loadURL('cerms://app/bug-report.html')
  } catch (error) {
    window.destroy()
    throw error
  }
}

async function openAbout(): Promise<void> {
  if (aboutWindow && !aboutWindow.isDestroyed()) {
    if (aboutWindow.isMinimized()) aboutWindow.restore()
    aboutWindow.show()
    aboutWindow.focus()
    return
  }
  const window = new BrowserWindow({
    icon: appIcon,
    width: 560,
    height: 580,
    useContentSize: true,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    show: false,
    title: 'About CERMS',
    backgroundColor: '#f6f7f5',
    ...(process.platform === 'darwin' ? { titleBarStyle: 'hiddenInset' as const } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  })
  aboutWindow = window
  window.setMenu(null)
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', (event) => event.preventDefault())
  window.webContents.on('will-attach-webview', (event) => event.preventDefault())
  window.once('ready-to-show', () => window.show())
  window.once('closed', () => {
    if (aboutWindow === window) aboutWindow = null
  })
  try {
    if (devUrl) await window.loadURL(new URL('about.html', devUrl).href)
    else await window.loadURL('cerms://app/about.html')
  } catch (error) {
    window.destroy()
    throw error
  }
}

async function createWindow(recover = false): Promise<void> {
  const window = new BrowserWindow({
    icon: appIcon,
    width: 480,
    height: 680,
    minWidth: 480,
    minHeight: 680,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    show: false,
    backgroundColor: '#071f19',
    title: 'CERMS 5',
    autoHideMenuBar: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  })
  mainWindow = window
  window.webContents.on('render-process-gone', () => banners.configure(null))
  window.webContents.on('did-start-navigation', (event) => {
    if (!event.isMainFrame || event.isSameDocument) return
    workstation.configure(null)
    banners.configure(null)
    newMemberAvailable = false
    newOrderAvailable = false
    const item = Menu.getApplicationMenu()?.getMenuItemById('new-member')
    if (item) item.enabled = false
    const orderItem = Menu.getApplicationMenu()?.getMenuItemById('new-order')
    if (orderItem) orderItem.enabled = false
  })
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', (event) => event.preventDefault())
  window.webContents.on('will-attach-webview', (event) => event.preventDefault())
  window.on('ready-to-show', () => window.show())
  window.on('closed', () => {
    mainWindow = null
    workstation.configure(null)
    banners.configure(null)
    newMemberAvailable = false
    newOrderAvailable = false
    const item = Menu.getApplicationMenu()?.getMenuItemById('new-member')
    if (item) item.enabled = false
    const orderItem = Menu.getApplicationMenu()?.getMenuItemById('new-order')
    if (orderItem) orderItem.enabled = false
    aboutWindow?.close()
    bugReportWindow?.close()
  })
  const url = new URL(devUrl || 'cerms://app/index.html')
  if (recover) url.searchParams.set('recover', '1')
  await window.loadURL(url.href)
}

function startDesktop() {
  const diagnostics = createDiagnosticJournal(
    join(app.getPath('userData'), 'process-diagnostics.json'),
  )
  setDiagnosticSink(diagnostics.append)
  diagnosticEvent('desktop.started')
  let reopening = false
  let stopping = false
  // Remember a requested recovery even if staff choose Quit or close the sign-in window.
  // The marker contains no identity, business or cart data.
  const recoveryMarker = join(app.getPath('userData'), 'workspace-interrupted')
  function rememberRecovery(pending: boolean) {
    try {
      if (pending) writeFileSync(recoveryMarker, '1', { mode: 0o600, flush: true })
      else if (existsSync(recoveryMarker)) unlinkSync(recoveryMarker)
    } catch {
      diagnosticFailure('desktop.recoveryMarker', undefined)
    }
  }
  const incidents = createIncidentOutbox(
    join(app.getPath('userData'), 'desktop-incidents'),
    {
      version: app.getVersion(),
      electron: process.versions.electron!,
      platform: process.platform,
      arch: process.arch,
    },
    async (data) => {
      // No renderer is attached to this private, nonpersistent session.
      const response = await session
        .fromPartition('incident-reporting')
        .fetch('https://us-central1-cerms-7af24.cloudfunctions.net/desktopIncident', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'omit',
          redirect: 'error',
          signal: AbortSignal.timeout(90000),
          body: JSON.stringify({ data }),
        })
      return (
        response.ok &&
        ((await response.json()) as { result?: { status?: string } }).result?.status === 'sent'
      )
    },
    () => app.isReady() && !stopping && !isTrainingOpen(),
  )
  const watches = new Map<BrowserWindow, ReturnType<typeof watchWindow>>()
  function windowKind(window: BrowserWindow): Incident['window'] {
    if (window === mainWindow) return 'workspace'
    if (window === assistantWindow) return 'assistant'
    if (window === bugReportWindow) return 'support'
    if (window === aboutWindow) return 'about'
    if (window === currentTrainingWindow()) return 'training'
    return 'other'
  }
  function recoverWindow(window: BrowserWindow, close: boolean) {
    if (window.isDestroyed() || stopping) return
    if (window !== mainWindow) {
      window.destroy()
      return
    }
    reopening = !close
    rememberRecovery(true)
    assistantWindow?.destroy()
    assistantUser = null
    bugReportWindow?.destroy()
    window.destroy()
    if (close) {
      app.quit()
      return
    }
    void createWindow(true)
      .catch((error) => {
        diagnosticFailure('desktop.reopenFailed', error)
        dialog.showErrorBox(
          'CERMS could not reopen',
          'Quit and reopen CERMS. Sign in to the same account and check Point of sale before recording another payment.',
        )
      })
      .finally(() => {
        reopening = false
      })
  }
  app.on('will-quit', () => {
    stopping = true
    incidents.stop()
    diagnosticEvent('desktop.stopped')
    diagnostics.flush()
  })
  app.on('browser-window-created', (_event, window) => {
    const watch = watchWindow({
      report: (failure) => {
        diagnosticFailure(
          failure.reason === 'unresponsive' ? 'desktop.windowFrozen' : 'desktop.rendererGone',
          { code: 'renderer-gone' },
        )
        incidents.record({ ...failure, window: windowKind(window) })
        if (window === mainWindow && failure.reason !== 'unresponsive') rememberRecovery(true)
      },
      prompt: async (failure, signal) => {
        const workspace = window === mainWindow
        const frozen = failure.reason === 'unresponsive'
        const action = workspace ? 'Reopen workspace' : 'Close affected window'
        const choices = frozen
          ? ['Keep waiting', action]
          : workspace
            ? [action, 'Quit CERMS']
            : [action]
        const title = workspace ? 'CERMS' : 'The ' + windowKind(window) + ' window'
        const options: Electron.MessageBoxOptions = {
          type: 'warning',
          title: 'CERMS recovery',
          message: title + (frozen ? ' is not responding' : ' stopped working'),
          detail:
            (frozen ? 'You can wait for this window to respond. ' : '') +
            (workspace
              ? 'Reopen and sign in to the same business and account to restore your saved cart. CERMS checks pending sales before retrying. Do not repeat a payment on your terminal.'
              : 'Close this window and reopen it from CERMS. Unsaved changes in this window may be lost.') +
            '\n\nCERMS automatically reports technical details privately to support.',
          buttons: choices,
          defaultId: 0,
          cancelId: frozen ? 0 : choices.length - 1,
          signal,
        }
        const result = await (window.isVisible()
          ? dialog.showMessageBox(window, options)
          : dialog.showMessageBox(options))
        const choice = choices[result.response]
        return choice === 'Keep waiting' ? 'wait' : choice === 'Quit CERMS' ? 'close' : 'recover'
      },
      recover: (close) => recoverWindow(window, close),
    })
    watches.set(window, watch)
    window.on('show', () => {
      if (window === mainWindow || window === assistantWindow || window === currentTrainingWindow())
        downloadProgress.show(window)
    })
    // Clear the Dock before the last native window disappears. A forced destroy
    // during recovery skips close, so also forget the old target on closed.
    window.on('close', () => downloadProgress.close(window))
    window.on('unresponsive', watch.stalled)
    window.on('responsive', watch.responsive)
    window.once('closed', () => {
      downloadProgress.close(window)
      watch.dispose()
      watches.delete(window)
    })
    window.webContents.on('render-process-gone', (_event, details) => {
      if (!stopping && !window.isDestroyed()) watch.gone(details.reason, details.exitCode)
    })
    window.webContents.on('did-fail-load', () => {
      diagnosticFailure('desktop.windowLoad', { code: 'load-failed' })
    })
    window.webContents.on('console-message', (event) => {
      if (event.level === 'error') diagnosticFailure('desktop.rendererConsole', undefined)
    })
  })
  protocol.registerSchemesAsPrivileged([
    { scheme: 'cerms', privileges: { standard: true, secure: true, supportFetchAPI: true } },
  ])
  app.on('window-all-closed', () => {
    if (!reopening && process.platform !== 'darwin') app.quit()
  })
  let started = false
  let finishingQuit = false
  let covered = false
  let showWorkspace = false
  let serviceStatus = createServiceStatusMonitor()
  const concealed = new Set<BrowserWindow>()
  workstation = createWorkstation((state) => {
    if (state.phase !== 'ready') {
      covered = false
      newMemberAvailable = false
      newOrderAvailable = false
      serviceStatus = createServiceStatusMonitor()
      banners.dismiss()
      banners.rentals(null)
      for (const window of [assistantWindow, bugReportWindow]) {
        if (!window || window.isDestroyed()) continue
        if (window.isVisible() || window.isMinimized()) concealed.add(window)
        window.hide()
      }
      if (mainWindow && !mainWindow.isDestroyed()) {
        if (mainWindow.isVisible() && !mainWindow.isMinimized()) {
          showWorkspace = true
          mainWindow.hide()
        }
        mainWindow.webContents.send('workstation:changed', state)
      }
    } else {
      if (showWorkspace && mainWindow && !mainWindow.isDestroyed() && !isTrainingOpen())
        mainWindow.showInactive()
      showWorkspace = false
      concealed.clear()
    }
    refreshCreationMenus()
  })
  // Ignore launch arguments. The first window shows itself when it is ready.
  function returnToApp() {
    if (!started || finishingQuit) return
    if (workstation.blocked() && !covered) return
    const target = currentTrainingWindow() ?? mainWindow
    if (!target || target.isDestroyed()) {
      // On Mac the process can outlive its last window.
      void createWindow(existsSync(recoveryMarker)).catch((error) =>
        diagnosticFailure('desktop.windowLoad', error),
      )
      return
    }
    if (process.platform === 'darwin' && app.isHidden()) app.show()
    if (target.isMinimized()) target.restore()
    target.show()
    target.focus()
  }
  app.on('second-instance', returnToApp)
  app.on('activate', returnToApp)
  banners = createDesktopNotifications({
    supported: () => app.isReady() && Notification.isSupported(),
    active: () =>
      !!mainWindow &&
      !mainWindow.isDestroyed() &&
      !isTrainingOpen() &&
      !finishingQuit &&
      !workstation.blocked(),
    create: (title, body) => new Notification({ title, body, silent: true }),
    focus: returnToApp,
  })
  app.on('will-quit', () => banners.configure(null))

  return app.whenReady().then(async () => {
    const interrupted = incidents.start()
    if (interrupted) rememberRecovery(true)
    const incidentRetry = setInterval(() => void incidents.flush(), 60000)
    incidentRetry.unref()
    app.once('will-quit', () => clearInterval(incidentRetry))
    powerMonitor.on('suspend', () => {
      for (const watch of watches.values()) watch.responsive()
    })
    powerMonitor.on('suspend', () => workstation.signal('suspend'))
    powerMonitor.on('resume', () => workstation.signal('resume'))
    powerMonitor.on('lock-screen', () => workstation.signal('lock-screen'))
    powerMonitor.on('unlock-screen', () => workstation.signal('unlock-screen'))
    const idleTimer = setInterval(() => {
      if (workstation.watchesIdle()) workstation.idle(powerMonitor.getSystemIdleTime())
    }, 5000)
    idleTimer.unref()
    app.once('will-quit', () => clearInterval(idleTimer))
    if (process.platform === 'win32') app.setAppUserModelId(packageInfo.build.appId)
    if (process.platform === 'darwin') app.dock?.setIcon(appIcon)
    let releaseUpdatesEnabled = false
    if (app.isPackaged) {
      try {
        const metadata = JSON.parse(readFileSync(join(app.getAppPath(), 'package.json'), 'utf8'))
        releaseUpdatesEnabled =
          metadata.cermsRelease?.updatesEnabled === true &&
          existsSync(join(process.resourcesPath, 'app-update.yml'))
      } catch {
        /* Local previews do not opt into release updates. */
      }
    }
    let updateFinished: (() => void) | undefined
    const updates = createUpdateController(autoUpdater, {
      version: app.getVersion(),
      enabled: releaseUpdatesEnabled && ['darwin', 'win32'].includes(process.platform),
      disabledReason:
        app.isPackaged && process.platform === 'darwin' && !releaseUpdatesEnabled
          ? 'This Mac build uses manual updates. Automatic updates require a signed CERMS release.'
          : undefined,
      changed: (state) => {
        downloadProgress.update(state)
        if (state.phase === 'downloading') updateFinished ??= banners.completion('update')
        else if (state.phase === 'ready') updateFinished?.()
        else updateFinished = undefined
        if (mainWindow && !mainWindow.isDestroyed())
          mainWindow.webContents.send('app:update-state', state)
      },
    })
    // Read-only Firebase access is a user requirement, not just a disabled UI control.
    session.defaultSession.webRequest.onBeforeRequest(
      {
        urls: [
          'https://*.googleapis.com/*',
          'https://us-central1-cerms-7af24.cloudfunctions.net/*',
          'https://*.firebaseio.com/*',
          'https://*.firebasedatabase.app/*',
        ],
      },
      (details, callback) =>
        callback({
          cancel:
            (workstation.blocked() && !recoveryRead(details.url, details.method)) ||
            !allowFirebaseRequest(
              details.url,
              details.method,
              details.url.includes('/accounts:sendOobCode') ||
                details.url.includes('/accounts:update') ||
                details.url.startsWith('https://us-central1-cerms-7af24.cloudfunctions.net/') ||
                new URL(details.url).pathname.endsWith('/documents:commit')
                ? details.uploadData?.map((part) => part.bytes?.toString('utf8') ?? '').join('')
                : undefined,
            ),
        }),
    )
    // Commit bodies are independently narrowed above. Firebase validates the token's
    // signature; this additional gate rejects any other authenticated UID in CERMS.
    session.defaultSession.webRequest.onBeforeSendHeaders(
      { urls: ['https://firestore.googleapis.com/*'] },
      (details, callback) => {
        if (
          details.method !== 'POST' ||
          !new URL(details.url).pathname.endsWith('/documents:commit')
        )
          return callback({})
        const authorization = Object.entries(details.requestHeaders).find(
          ([key]) => key.toLowerCase() === 'authorization',
        )?.[1]
        callback({ cancel: !allowSystemSwitchAuthorization(authorization) })
      },
    )
    session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) =>
      callback(false),
    )
    session.defaultSession.setPermissionCheckHandler(() => false)
    protocol.handle('cerms', (request) => {
      const asset = rendererAsset(join(__dirname, '../renderer'), request.url)
      return asset
        ? net.fetch(pathToFileURL(asset).toString())
        : new Response('Forbidden', { status: 403 })
    })
    Menu.setApplicationMenu(
      Menu.buildFromTemplate(
        applicationMenu(
          process.platform,
          () => {
            void openAbout().catch((error: unknown) =>
              console.error('Unable to open About CERMS', error),
            )
          },
          !app.isPackaged,
          () => {
            if (
              !mainWindow ||
              isTrainingOpen() ||
              mainWindow.isDestroyed() ||
              !Menu.getApplicationMenu()?.getMenuItemById('new-member')?.enabled ||
              !isTrustedRenderer(mainWindow.webContents.getURL(), devUrl)
            )
              return
            if (mainWindow.isMinimized()) mainWindow.restore()
            mainWindow.show()
            mainWindow.focus()
            mainWindow.webContents.send('member:new')
          },
          () => {
            if (
              mainWindow &&
              !isTrainingOpen() &&
              !mainWindow.isDestroyed() &&
              Menu.getApplicationMenu()?.getMenuItemById('new-order')?.enabled &&
              isTrustedRenderer(mainWindow.webContents.getURL(), devUrl)
            ) {
              if (mainWindow.isMinimized()) mainWindow.restore()
              mainWindow.show()
              mainWindow.focus()
              mainWindow.webContents.send('order:new')
            }
          },
          () => {
            if (!workstation.blocked()) void updates.check(true)
          },
        ),
      ),
    )
    function trustedWindow(
      event: Electron.IpcMainInvokeEvent | Electron.IpcMainEvent,
      window: BrowserWindow | null,
    ): boolean {
      return (
        !!window &&
        !window.isDestroyed() &&
        event.sender === window.webContents &&
        event.senderFrame === window.webContents.mainFrame &&
        isTrustedRenderer(event.senderFrame.url, devUrl)
      )
    }
    ipcMain.on('diagnostics:event', (event, value: unknown) => {
      if (!trustedWindow(event, mainWindow)) return
      diagnostics.append(value)
      const entry = value as { process?: string; phase?: string } | null
      if (entry?.process === 'renderer.reactBoundary' && entry.phase === 'failed')
        watches.get(mainWindow!)?.gone('view-failed', null)
    })
    const quietChannels = new Set([
      'desktop:rental-times',
      'app:update-state',
      'app:service-status',
      'app:info',
      'app:about-info',
      'order:new-available',
      'member:new-available',
      'assistant:user',
      'assistant:context',
      'support-ai:state',
    ])
    const handle: typeof ipcMain.handle = (channel, listener) => {
      ipcMain.handle(channel, (event, ...args: unknown[]) => {
        if (
          workstation.blocked() &&
          !quietChannels.has(channel) &&
          !channel.startsWith('workstation:') &&
          ![
            'app:window-mode',
            'desktop:notification-settings',
            'assistant:close',
            'support-ai:cancel',
            'app:close-about',
          ].includes(channel)
        )
          throw Error('Unlock CERMS and finish refreshing before continuing.')
        return quietChannels.has(channel)
          ? listener(event, ...args)
          : withDiagnostic(`desktop.${channel.replaceAll(':', '-')}`, () =>
              listener(event, ...args),
            )
      })
    }
    handle('workstation:configure', (event, value: unknown) => {
      if (!trustedWindow(event, mainWindow) || !value) throw Error('Untrusted request')
      workstation.configure(value)
      rememberRecovery(false)
    })
    handle('workstation:lock', (event) => {
      if (!trustedWindow(event, mainWindow)) throw Error('Untrusted request')
      workstation.lock()
    })
    ipcMain.on('workstation:covered', (event, revision: unknown) => {
      const state = workstation.state()
      if (
        !trustedWindow(event, mainWindow) ||
        state.revision !== revision ||
        state.phase === 'away' ||
        state.phase === 'ready'
      )
        return
      covered = true
      if (showWorkspace && !isTrainingOpen()) mainWindow!.show()
      showWorkspace = false
    })
    handle('workstation:complete', (event, revision: unknown, times: unknown) => {
      if (
        !trustedWindow(event, mainWindow) ||
        typeof revision !== 'number' ||
        !Array.isArray(times) ||
        !times.every(Number.isSafeInteger)
      )
        throw Error('Untrusted request')
      const windows = [...concealed]
      if (!covered || !workstation.complete(revision)) return false
      banners.rentals(times)
      if (!isTrainingOpen())
        for (const window of windows) if (!window.isDestroyed()) window.showInactive()
      return true
    })
    handle('desktop:notification-settings', (event, preferences: unknown) => {
      if (!trustedWindow(event, mainWindow)) throw Error('Untrusted request')
      return banners.configure(preferences)
    })
    handle('desktop:notification-test', (event) => {
      if (!trustedWindow(event, mainWindow)) throw Error('Untrusted request')
      return banners.test()
    })
    ipcMain.on('desktop:unread', (event, value: unknown) => {
      if (trustedWindow(event, mainWindow) && typeof value === 'boolean') banners.message(value)
    })
    handle('desktop:rental-times', (event, times: unknown) => {
      if (!trustedWindow(event, mainWindow)) throw Error('Untrusted request')
      if (!workstation.blocked()) banners.rentals(times)
    })
    session.defaultSession.on('will-download', (_event, item, source) => {
      if (!mainWindow || source !== mainWindow.webContents || !isTrustedRenderer(source.getURL(), devUrl) ||
          !item.getURL().startsWith('blob:') || !item.getFilename().toLowerCase().endsWith('.csv')) return
      const completed = banners.completion('report')
      item.once('done', (_event, state) => {
        if (state === 'completed') completed()
      })
    })
    handle('app:update-state', (event) => {
      if (!trustedWindow(event, mainWindow)) throw new Error('Untrusted request')
      return updates.state()
    })
    handle('announcements:list', (event, token: unknown, cursor: unknown) => {
      if (!trustedWindow(event, mainWindow)) throw Error('Untrusted request')
      return announcements.page(token, cursor)
    })
    handle('announcements:open-link', (event, request: unknown) => {
      if (!trustedWindow(event, mainWindow)) throw Error('Untrusted request')
      return announcements.open(request)
    })
    handle('training:open', (event, options: unknown) => {
      if (!trustedWindow(event, mainWindow)) throw new Error('Untrusted request')
      const track = (options as { track?: unknown } | undefined)?.track ?? 'employee'
      if (
        !['employee', 'management'].includes(String(track)) ||
        (options &&
          (typeof options !== 'object' || Object.keys(options).some((k) => k !== 'track')))
      )
        throw Error('Choose an employee or manager training course.')
      return openTrainingWindow({
        parent: mainWindow!,
        icon: appIcon,
        devUrl,
        onModeChanged: () => {
          if (isTrainingOpen()) banners.dismiss()
          else void incidents.flush()
          refreshCreationMenus()
        },
        track: track as 'employee' | 'management',
      })
    })
    handle('app:update-check', (event) => {
      if (!trustedWindow(event, mainWindow)) throw new Error('Untrusted request')
      return updates.check(true)
    })
    handle('app:update-install', async (event) => {
      if (!trustedWindow(event, mainWindow)) throw new Error('Untrusted request')
      if (updates.state().phase !== 'ready') return false
      const result = await dialog.showMessageBox(mainWindow!, {
        type: 'question',
        title: 'Install CERMS update',
        message: 'Install the update and restart CERMS?',
        detail: 'Finish checkout and save any open forms first. You will need to sign in again.',
        buttons: ['Install and restart', 'Cancel'],
        defaultId: 1,
        cancelId: 1,
      })
      return result.response === 0 && updates.install()
    })
    handle('app:service-status', (event) => {
      if (!trustedWindow(event, mainWindow)) throw new Error('Untrusted request')
      return serviceStatus()
    })
    handle('receipt:printers', async (event) => {
      if (!trustedWindow(event, mainWindow)) throw new Error('Untrusted request')
      return (await mainWindow!.webContents.getPrintersAsync()).map(({ name, displayName }) => ({
        name,
        displayName,
      }))
    })
    handle('receipt:print', async (event, request: unknown) => {
      if (!trustedWindow(event, mainWindow)) throw new Error('Untrusted request')
      await printReceipt(mainWindow!, request)
    })
    handle('app:open-about', async (event) => {
      if (!trustedWindow(event, mainWindow)) throw new Error('Untrusted request')
      await openAbout()
    })
    handle('order:new-available', (event, available: unknown) => {
      if (!trustedWindow(event, mainWindow) || typeof available !== 'boolean')
        throw new Error('Untrusted request')
      newOrderAvailable = !workstation.blocked() && available
      refreshCreationMenus()
    })
    handle('member:new-available', (event, available: unknown) => {
      if (!trustedWindow(event, mainWindow) || typeof available !== 'boolean')
        throw new Error('Untrusted request')
      newMemberAvailable = !workstation.blocked() && available
      refreshCreationMenus()
    })
    handle('app:about-info', (event): AboutInfo => {
      if (!trustedWindow(event, aboutWindow)) throw new Error('Untrusted request')
      return aboutInfo()
    })
    handle('app:close-about', (event) => {
      if (!trustedWindow(event, aboutWindow)) throw new Error('Untrusted request')
      aboutWindow?.close()
    })
    handle('app:copy-about-info', (event) => {
      if (!trustedWindow(event, aboutWindow)) throw new Error('Untrusted request')
      const info = aboutInfo()
      clipboard.writeText(
        `CERMS ${info.version}\nPlatform: ${info.platform} (${process.arch})\nElectron: ${info.electron}\n${info.author}`,
      )
    })
    handle('app:window-mode', async (event, mode: unknown) => {
      if (
        !mainWindow ||
        event.sender !== mainWindow.webContents ||
        event.senderFrame !== mainWindow.webContents.mainFrame ||
        !isTrustedRenderer(event.senderFrame.url, devUrl) ||
        (mode !== 'login' && mode !== 'workspace')
      )
        throw new Error('Untrusted request')
      if (mode === 'login') {
        if (workstation.blocked()) bugReportWindow?.destroy()
        workstation.configure(null)
      }
      await setWindowMode(mainWindow, mode)
    })
    handle('app:report-installation', async (event, token: unknown) => {
      if (
        !trustedWindow(event, mainWindow) ||
        typeof token !== 'string' ||
        !token ||
        token.length > 20000
      )
        throw Error('Untrusted installation report')
      try {
        return await installationReporter.report(token)
      } catch {
        console.warn('Installation notification remains pending; it will retry after sign-in.')
        return 'pending'
      }
    })
    handle('app:info', (event): AppInfo => {
      if (
        !mainWindow ||
        event.sender !== mainWindow.webContents ||
        event.senderFrame !== mainWindow.webContents.mainFrame ||
        !isTrustedRenderer(event.senderFrame.url, devUrl)
      )
        throw new Error('Untrusted request')
      return {
        version: app.getVersion(),
        electron: process.versions.electron,
        platform: process.platform,
        packaged: app.isPackaged,
      }
    })
    handle('member:open-file', async (event, url: unknown) => {
      if (
        !mainWindow ||
        event.sender !== mainWindow.webContents ||
        event.senderFrame !== mainWindow.webContents.mainFrame ||
        !isTrustedRenderer(event.senderFrame.url, devUrl) ||
        typeof url !== 'string' ||
        !isMemberFileUrl(url)
      ) {
        throw new Error('This attachment cannot be opened by CERMS.')
      }
      await shell.openExternal(url)
    })
    handle('bug-report:open', async (event, auth: unknown) => {
      if (!trustedWindow(event, mainWindow) || !auth || typeof auth !== 'object')
        throw new Error('Untrusted request')
      await openBugReport(auth as { token: string; email: string; uid: string; business: string })
    })
    handle('bug-report:open-login', async (event, email: unknown) => {
      if (
        !trustedWindow(event, mainWindow) ||
        (email !== undefined && (typeof email !== 'string' || email.length > 320))
      )
        throw new Error('Untrusted support request')
      await openBugReport(
        { token: '', email: typeof email === 'string' ? email : '', uid: '', business: '' },
        true,
      )
    })
    handle('assistant:open', async (event) => {
      if (!trustedWindow(event, mainWindow)) throw new Error('Untrusted request')
      await openAssistant()
    })
    handle('assistant:context', (event) => {
      if (!trustedWindow(event, assistantWindow)) throw new Error('Untrusted request')
      return { user: assistantUser, version: app.getVersion() }
    })
    handle('assistant:close', (event) => {
      if (!trustedWindow(event, assistantWindow)) throw new Error('Untrusted request')
      assistantWindow?.close()
    })
    handle('assistant:user', (event, user: unknown) => {
      if (!trustedWindow(event, mainWindow) || !(user === null || validAssistantUser(user)))
        throw new Error('Untrusted assistant context')
      if (assistantUser?.uid !== user?.uid || assistantUser?.business !== user?.business) {
        finishAiConversation('session-changed')
        assistantWindow?.close()
      }
      assistantUser = user === null ? null : { ...user }
      if (!user) banners.configure(null)
    })
    handle('support-ai:remove', async (event) => {
      if (!trustedWindow(event, mainWindow)) throw new Error('Untrusted request')
      if (aiSupport.state().busy || guidedSetup?.running())
        throw new Error('Finish or cancel the current assistant operation first.')
      const choice = await dialog.showMessageBox(mainWindow!, {
        type: 'question',
        title: 'Remove CERMS Assistant download?',
        message: 'Remove the CERMS Assistant model from this computer?',
        detail:
          'Ollama and other models stay installed. Other apps using this same model will need to download it again.',
        buttons: ['Cancel', 'Remove download'],
        defaultId: 0,
        cancelId: 0,
        noLink: true,
      })
      if (choice.response !== 1) return { ...aiSupport.state(), turns: [] }
      const state = await aiSupport.remove()
      if (!state.modelReady && !state.error) {
        finishAiConversation('model-removed')
        guidedSetup?.reset()
      }
      return { ...assistantState(), turns: [] }
    })
    handle('support-ai:state', async (event) => {
      if (!trustedWindow(event, assistantWindow) && !trustedWindow(event, mainWindow))
        throw new Error('Untrusted request')
      // Guided setup owns its polling loop. A Settings read must not race it.
      if (!guidedSetup?.running()) await aiSupport.check()
      const state = assistantState()
      return trustedWindow(event, mainWindow) ? { ...state, turns: [] } : state
    })
    handle('support-ai:setup', async (event) => {
      if (!trustedWindow(event, assistantWindow)) throw new Error('Untrusted request')
      if (aiSupport.state().busy || guidedSetup?.running()) return assistantState()
      // Only this deliberate setup action may download/open the verified official installer.
      void guidedSetup?.start()
      return assistantState()
    })
    handle('support-ai:setup-check', (event) => {
      if (!trustedWindow(event, assistantWindow)) throw new Error('Untrusted request')
      guidedSetup?.recheck()
      return assistantState()
    })
    handle('support-ai:setup-reopen', async (event) => {
      if (!trustedWindow(event, assistantWindow)) throw new Error('Untrusted request')
      await guidedSetup?.reopen()
      return assistantState()
    })
    handle('support-ai:ask', async (event, question: unknown) => {
      if (!trustedWindow(event, assistantWindow)) throw new Error('Untrusted request')
      if (guidedSetup?.running()) throw new Error('Finish or pause setup first.')
      if (!aiConversationOutbox)
        throw new Error(
          'AI conversation email storage is unavailable. You can still submit a ticket.',
        )
      await aiSupport.ask(question)
      return assistantState()
    })
    handle('support-ai:cancel', (event) => {
      if (!trustedWindow(event, assistantWindow)) throw new Error('Untrusted request')
      guidedSetup?.cancel()
      return assistantState()
    })
    handle('support-ai:reset', (event) => {
      if (!trustedWindow(event, assistantWindow)) throw new Error('Untrusted request')
      return finishAiConversation('new-conversation')
    })
    handle('support-ai:finish', (event) => {
      if (!trustedWindow(event, assistantWindow)) throw new Error('Untrusted request')
      return finishAiConversation('end-button')
    })
    handle('bug-report:context', async (event): Promise<BugReportContext> => {
      if (!trustedWindow(event, bugReportWindow) || !bugReportAuth || !mainWindow)
        throw new Error('Bug report session is unavailable.')
      const logs = diagnostics.report()
      return {
        ...(loginSupport ? { mode: 'login' as const } : {}),
        email: bugReportAuth.email,
        uid: bugReportAuth.uid,
        business: bugReportAuth.business,
        version: app.getVersion(),
        platform: process.platform,
        electron: process.versions.electron,
        logs,
      }
    })
    handle('bug-report:capture-main', async (event): Promise<BugReportFile> => {
      if (!trustedWindow(event, bugReportWindow) || !mainWindow)
        throw new Error('The main CERMS window is unavailable.')
      const image = await mainWindow.webContents.capturePage()
      const base64 = image.toJPEG(80).toString('base64')
      return {
        name: `cerms-main-${Date.now()}.jpg`,
        contentType: 'image/jpeg',
        base64,
        size: Buffer.byteLength(base64, 'base64'),
      }
    })
    handle('bug-report:choose-files', async (event): Promise<BugReportFile[]> => {
      if (!trustedWindow(event, bugReportWindow)) throw new Error('Untrusted request')
      const result = await dialog.showOpenDialog(bugReportWindow!, {
        title: 'Attach bug-report files',
        properties: ['openFile', 'multiSelections'],
      })
      if (result.canceled) return []
      const files: BugReportFile[] = []
      let total = 0
      for (const path of result.filePaths.slice(0, 10)) {
        const data = await readFile(path)
        if (data.byteLength > 8 * 1024 * 1024 || total + data.byteLength > 8 * 1024 * 1024)
          throw new Error('Screenshots and attachments must total no more than 8 MB.')
        total += data.byteLength
        files.push({
          name: path.split(/[\\/]/).pop() || 'attachment',
          contentType: supportFileType(path),
          base64: data.toString('base64'),
          size: data.byteLength,
        })
      }
      return files
    })
    handle('bug-report:submit', async (event, payload: unknown) => {
      if (!trustedWindow(event, bugReportWindow) || !bugReportAuth)
        throw new Error('Bug report session is unavailable.')
      if (!payload || typeof payload !== 'object') throw new Error('Invalid bug report.')
      const report = payload as BugReportPayload
      if (
        !Array.isArray(report.files) ||
        !Array.isArray(report.screenshots) ||
        report.files.length > 10 ||
        report.screenshots.length > 5 ||
        [...report.files, ...report.screenshots].reduce((sum, file) => sum + file.size, 0) >
          8 * 1024 * 1024
      )
        throw new Error('Use at most 10 files and 5 screenshots, totaling no more than 8 MB.')
      const response = await net.fetch(loginSupport ? loginSupportEndpoint : bugReportEndpoint, {
        method: 'POST',
        headers: {
          ...(!loginSupport ? { Authorization: `Bearer ${bugReportAuth.token}` } : {}),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ data: payload as BugReportPayload }),
      })
      const result = (await response.json()) as {
        result?: { reportId?: string }
        error?: { message?: string }
      }
      if (!response.ok || !result.result?.reportId)
        throw new Error(result.error?.message || 'Bug report could not be sent. Please retry.')
      return result.result
    })
    handle('bug-report:close', (event) => {
      if (!trustedWindow(event, bugReportWindow)) throw new Error('Untrusted request')
      bugReportWindow?.close()
    })
    const aiOutboxPath = join(app.getPath('userData'), 'ai-support-email-outbox.json')
    try {
      aiConversationOutbox = createAiConversationOutbox({
        version: app.getVersion(),
        platform: process.platform,
        device: hostname() || 'Unnamed device',
        read: () => {
          try {
            return readFileSync(aiOutboxPath, 'utf8')
          } catch (error) {
            if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
            throw error
          }
        },
        write: (text) => {
          mkdirSync(app.getPath('userData'), { recursive: true, mode: 0o700 })
          const temporary = aiOutboxPath + '.' + randomUUID() + '.tmp'
          try {
            writeFileSync(temporary, text, {
              encoding: 'utf8',
              mode: 0o600,
              flag: 'wx',
              flush: true,
            })
            renameSync(temporary, aiOutboxPath)
          } catch (error) {
            try {
              unlinkSync(temporary)
            } catch {
              /* Preserve the existing journal. */
            }
            throw error
          }
        },
        post: async (data) => {
          const response = await net.fetch(aiConversationEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ data }),
            signal: AbortSignal.timeout(60000),
          })
          const result = (await response.json()) as { result?: { status?: string } }
          if (!response.ok || !['sent', 'review'].includes(result.result?.status ?? ''))
            throw new Error('Conversation email is pending.')
          return result.result!.status as 'sent' | 'review'
        },
      })
    } catch {
      console.error('AI conversation email storage needs review; existing files were preserved.')
    }
    void aiConversationOutbox?.flush().catch(() => {})
    const aiEmailRetry = setInterval(() => {
      void aiConversationOutbox?.flush().catch(() => {})
    }, 60000)
    aiEmailRetry.unref()
    app.on('before-quit', (event) => {
      if (finishingQuit) return
      try {
        finishAiConversation('application-quit')
      } catch {
        event.preventDefault()
        dialog.showErrorBox(
          'AI conversation could not be saved',
          'Free disk space and try quitting again.',
        )
        return
      }
      if (!aiConversationOutbox?.pending()) {
        clearInterval(aiEmailRetry)
        return
      }
      event.preventDefault()
      finishingQuit = true
      clearInterval(aiEmailRetry)
      let deadline: ReturnType<typeof setTimeout>
      void Promise.race([
        aiConversationOutbox.flush(),
        new Promise<void>((resolve) => {
          deadline = setTimeout(resolve, 8000)
        }),
      ])
        .catch(() => {})
        .finally(() => {
          clearTimeout(deadline)
          app.quit()
        })
    })
    await createWindow(interrupted || existsSync(recoveryMarker))
    started = true
    const startupUpdate = setTimeout(() => {
      void updates.check()
    }, 15000)
    const updateInterval = setInterval(
      () => {
        void updates.check()
      },
      (app.getVersion().includes('-') ? 5 * 60 : 4 * 60 * 60) * 1000,
    )
    startupUpdate.unref()
    updateInterval.unref()
    app.once('before-quit', () => {
      clearTimeout(startupUpdate)
      clearInterval(updateInterval)
    })
  })
}

import type { AiSupportState } from '../shared/ai-support'
import type { AssistantSetupState } from '../shared/assistant-setup'
import { beginDiagnostic, diagnosticEvent } from '../shared/diagnostics'

function pause(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted()
    const done = () => {
      signal.removeEventListener('abort', abort)
      resolve()
    }
    const timer = setTimeout(done, ms)
    const abort = () => {
      clearTimeout(timer)
      reject(new DOMException('Canceled', 'AbortError'))
    }
    signal.addEventListener('abort', abort, { once: true })
  })
}
export function createAssistantSetup({
  platform,
  check,
  downloadModel,
  cancelModel,
  prepareInstaller,
  openInstaller,
  startOllama,
  changed,
  wait = pause,
  now = Date.now,
  maxWaitMs = 10 * 60 * 1000,
}: {
  platform: string
  check(): Promise<AiSupportState>
  downloadModel(): Promise<AiSupportState>
  cancelModel(): void
  prepareInstaller(
    signal: AbortSignal,
    progress: (completed: number, total: number) => void,
  ): Promise<string>
  openInstaller(path: string, signal: AbortSignal): Promise<void>
  startOllama(): Promise<boolean>
  changed(): void
  wait?: (ms: number, signal: AbortSignal) => Promise<void>
  now?: () => number
  maxWaitMs?: number
}) {
  let state: AssistantSetupState = {
    stage: 'idle',
    platform: platform === 'win32' || platform === 'darwin' ? platform : 'unsupported',
    message: 'One-time setup. We will guide you through it.',
  }
  let job: AbortController | undefined
  let wake: AbortController | undefined
  let requestedCheck = false
  let installerPath: string | undefined
  const update = (patch: Partial<AssistantSetupState>) => {
    if (patch.stage && patch.stage !== state.stage)
      diagnosticEvent(`assistant.setup.${patch.stage}`)
    state = {
      ...state,
      percent: undefined,
      completed: undefined,
      total: undefined,
      error: undefined,
      ...patch,
    }
    changed()
  }
  async function start() {
    if (job || state.platform === 'unsupported') return
    const controller = new AbortController(),
      signal = controller.signal
    job = controller
    requestedCheck = false
    const log = beginDiagnostic('assistant.guidedSetup')
    const current = () => {
      signal.throwIfAborted()
      if (job !== controller) throw new DOMException('Canceled', 'AbortError')
    }
    update({ stage: 'checking', message: 'Checking what is already installed…' })
    try {
      let local = await check()
      current()
      if (local.runtime === 'unknown') throw new Error(local.message)
      if (!local.modelReady && local.runtime !== 'available') {
        update({ stage: 'checking', message: 'Looking for Ollama on this computer…' })
        const existing = await startOllama()
        current()
        if (!existing) {
          update({
            stage: 'downloading-installer',
            message: 'Downloading the official Ollama installer…',
          })
          const path = await prepareInstaller(signal, (completed, total) => {
            if (job === controller && !signal.aborted)
              update({
                stage: 'downloading-installer',
                message:
                  completed === total
                    ? 'Verifying the Ollama download…'
                    : 'Downloading the official Ollama installer…',
                completed,
                total,
                percent: Math.min(100, Math.floor((completed / total) * 100)),
              })
          })
          installerPath = path
          current()
          update({
            stage: 'opening-installer',
            installerAvailable: true,
            message: 'Opening the Ollama installer…',
          })
          await openInstaller(path, signal)
          current()
        }
        const starting = 'Ollama found. Waiting for its local service to start…'
        update({
          stage: 'waiting-for-ollama',
          installerAvailable: !existing,
          message: existing
            ? starting
            : state.platform === 'darwin'
              ? 'Drag Ollama to Applications, then open Ollama. We will detect it automatically.'
              : 'Finish the Windows installer. If Ollama is already open, choose Check connection.',
        })
        const began = now()
        const deadline = began + maxWaitMs
        let launchTried = existing
        let showHelp = false
        const recovery =
          state.platform === 'win32'
            ? 'CERMS can’t reach Ollama on this PC. If installed, quit Ollama from the system tray, reopen it from Start and choose Check connection.'
            : 'CERMS can’t reach Ollama. If installed, quit Ollama, reopen it from Applications and choose Check connection.'
        while (true) {
          current()
          if (requestedCheck) {
            requestedCheck = false
            showHelp = true
            update({ message: 'Checking the local connection…' })
          }
          local = await check()
          current()
          if (local.runtime === 'available') break
          if (!launchTried && local.runtime === 'missing') {
            launchTried = await startOllama()
            current()
            if (launchTried) update({ installerAvailable: false, message: starting })
          }
          if (local.runtime === 'unknown' || now() - began >= 15000) showHelp = true
          if (showHelp) {
            const message = local.runtime === 'unknown' ? local.message : recovery
            if (state.message !== message) update({ message })
          }
          if (now() >= deadline)
            throw new Error(
              local.runtime === 'unknown'
                ? local.message
                : 'Ollama is not running yet. Finish installation or restart Ollama, then choose Retry setup.',
            )
          if (requestedCheck) continue
          const sleep = new AbortController()
          wake = sleep
          try {
            await wait(1500, AbortSignal.any([signal, sleep.signal]))
          } catch (error) {
            if (!sleep.signal.aborted) throw error
          } finally {
            wake = undefined
          }
        }
      }
      current()
      if (!local.modelReady) {
        update({
          stage: 'downloading-model',
          message: 'Ollama is ready. Downloading the AI model automatically…',
        })
        local = await downloadModel()
        current()
        if (!local.modelReady || local.error)
          throw new Error(
            local.error || 'The AI model did not finish downloading. Choose Retry setup to resume.',
          )
      }
      update({
        stage: 'ready',
        percent: 100,
        message: 'Your assistant is ready. You can start chatting.',
      })
      log.finish()
    } catch (error) {
      log.finish(error, true)
      const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined
      const message =
        code === 'ENOSPC'
          ? 'There is not enough free disk space. Free some space, then choose Retry setup.'
          : code === 'EACCES' || code === 'EPERM'
            ? 'CERMS could not save or open the installer. Check this computer’s access restrictions, then retry.'
            : error instanceof TypeError
              ? 'The download could not connect. Check your internet connection and choose Retry setup.'
              : error instanceof Error
                ? error.message
                : 'Setup could not finish. Check your internet connection and free space, then retry.'
      update(
        signal.aborted
          ? { stage: 'paused', message: 'Setup paused. Continue when you are ready.' }
          : { stage: 'error', message: 'Setup needs your attention.', error: message },
      )
    } finally {
      if (job === controller) job = undefined
      changed()
    }
  }
  return {
    state: () => ({ ...state }),
    running: () => !!job,
    start,
    recheck() {
      if (state.stage !== 'waiting-for-ollama' || !job || job.signal.aborted) return
      requestedCheck = true
      wake?.abort()
    },
    cancel() {
      job?.abort()
      cancelModel()
    },
    async reopen() {
      if (state.stage !== 'waiting-for-ollama' || !job || job.signal.aborted) return
      if (state.installerAvailable && installerPath) await openInstaller(installerPath, job.signal)
      else await startOllama()
    },
    reset() {
      if (job) return
      installerPath = undefined
      update({
        stage: 'idle',
        installerAvailable: false,
        message: 'One-time setup. We will guide you through it.',
      })
    },
  }
}

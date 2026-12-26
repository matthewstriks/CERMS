import type { BrowserWindow } from 'electron'
import type { AiSupportState } from '../shared/ai-support'
import type { UpdateState } from '../shared/updates'

type Target = Pick<BrowserWindow, 'isDestroyed' | 'setProgressBar'>

// Windows shows progress per window. The Mac Dock has a single app-wide bar.
export function createDownloadProgress(platform: NodeJS.Platform) {
  const windows = new Map<Target, number>()
  let update: number | undefined
  let assistant: number | undefined

  function fraction(percent?: number) {
    // A value above 1 animates on Windows but can look complete on a Mac.
    if (percent === undefined || !Number.isFinite(percent) || percent <= 0)
      return platform === 'win32' ? 2 : 0
    return Math.min(1, percent / 100)
  }

  function paint(window: Target, value: number) {
    if (window.isDestroyed() || windows.get(window) === value) return
    try {
      window.setProgressBar(value)
      windows.set(window, value)
    } catch {
      // A closing window or unavailable taskbar must never interrupt a transfer.
    }
  }

  function refresh() {
    // Keep tracking setup behind an update, then resume at its current percentage.
    const value = update ?? assistant ?? -1
    for (const window of windows.keys()) {
      if (window.isDestroyed()) continue
      paint(window, value)
      if (platform === 'darwin') break
    }
  }

  return {
    show(window: Target) {
      if (platform !== 'win32' && platform !== 'darwin') return
      windows.set(window, -1)
      refresh()
    },
    close(window: Target) {
      if (!windows.has(window)) return
      if (platform === 'darwin' && windows.size === 1) paint(window, -1)
      windows.delete(window)
      refresh()
    },
    update(state: Pick<UpdateState, 'phase' | 'percent'>) {
      update = state.phase === 'downloading' ? fraction(state.percent) : undefined
      refresh()
    },
    assistant(state: Pick<AiSupportState, 'setup' | 'percent' | 'error' | 'modelReady'>) {
      const stage = state.setup?.stage
      if (stage === 'downloading-installer') assistant = fraction(state.setup?.percent)
      else if (stage === 'downloading-model' && !state.error && !state.modelReady)
        assistant = fraction(state.percent)
      else assistant = undefined
      refresh()
    },
  }
}

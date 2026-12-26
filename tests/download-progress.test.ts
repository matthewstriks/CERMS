import { describe, expect, it, vi } from 'vitest'
import { createDownloadProgress } from '../src/main/download-progress'
import type { AssistantSetupStage } from '../src/shared/assistant-setup'

function target() {
  const setProgressBar = vi.fn()
  return {
    isDestroyed: vi.fn(() => false),
    setProgressBar,
    values: () => setProgressBar.mock.calls.map(([value]) => value),
  }
}

const setup = (stage: AssistantSetupStage, percent?: number) => ({
  setup: { stage, platform: 'darwin' as const, message: '', percent },
  modelReady: stage === 'ready',
})

describe('CERMS taskbar and Dock progress', () => {
  it('uses the Windows pending animation, clamps percentages and clears all taskbar buttons', () => {
    const progress = createDownloadProgress('win32')
    const main = target(),
      assistant = target()
    progress.show(main)
    progress.update({ phase: 'checking' })
    progress.update({ phase: 'downloading' })
    progress.update({ phase: 'downloading', percent: NaN })
    progress.update({ phase: 'downloading', percent: 24 })
    progress.show(assistant)
    progress.update({ phase: 'downloading', percent: 24 })
    progress.update({ phase: 'downloading', percent: 112 })
    progress.update({ phase: 'ready', percent: 100 })
    expect(main.values()).toEqual([2, 0.24, 1, -1])
    expect(assistant.values()).toEqual([0.24, 1, -1])
  })

  it('uses one Mac bar and separates installer progress from the model and manual prompts', () => {
    const progress = createDownloadProgress('darwin')
    const main = target(),
      assistant = target()
    progress.show(main)
    progress.show(assistant)
    progress.assistant(setup('checking'))
    progress.assistant(setup('downloading-installer'))
    progress.assistant({ ...setup('downloading-installer', 60), percent: 12 })
    progress.assistant(setup('opening-installer'))
    progress.assistant(setup('waiting-for-ollama'))
    progress.assistant({ ...setup('downloading-model', 100), percent: 35 })
    progress.assistant(setup('ready', 100))
    expect(main.values()).toEqual([0, 0.6, -1, 0.35, -1])
    expect(assistant.values()).toEqual([])
  })

  it('keeps updates visible while setup changes and resumes the latest live download', () => {
    const progress = createDownloadProgress('win32')
    const main = target()
    progress.show(main)
    progress.assistant(setup('downloading-installer', 10))
    progress.update({ phase: 'downloading', percent: 42 })
    progress.assistant(setup('waiting-for-ollama'))
    progress.assistant({ ...setup('downloading-model'), percent: 73 })
    progress.update({ phase: 'error' })
    progress.assistant(setup('paused'))
    progress.assistant(setup('downloading-installer', 33))
    progress.assistant(setup('error'))
    expect(main.values()).toEqual([0.1, 0.42, 0.73, -1, 0.33, -1])
  })

  it('clears a closing Dock target and restores live progress on a replacement window', () => {
    const progress = createDownloadProgress('darwin')
    const main = target(),
      replacement = target()
    progress.show(main)
    progress.update({ phase: 'downloading', percent: 58 })
    progress.close(main)
    progress.update({ phase: 'downloading', percent: 69 })
    progress.show(replacement)
    progress.update({ phase: 'current' })
    expect(main.values()).toEqual([0.58, -1])
    expect(replacement.values()).toEqual([0.69, -1])
  })

  it('isolates unavailable native indicators and stops updating destroyed windows', () => {
    const progress = createDownloadProgress('win32')
    const main = target(),
      other = target()
    progress.show(main)
    progress.show(other)
    main.setProgressBar.mockImplementationOnce(() => {
      throw Error('unavailable')
    })
    progress.update({ phase: 'downloading', percent: 10 })
    main.isDestroyed.mockReturnValue(true)
    progress.update({ phase: 'downloading', percent: 20 })
    progress.update({ phase: 'error' })
    expect(main.values()).toEqual([0.1])
    expect(other.values()).toEqual([0.1, 0.2, -1])
  })
})

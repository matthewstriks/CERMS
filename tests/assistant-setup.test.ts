import { expect, it, vi } from 'vitest'
import { createAssistantSetup } from '../src/main/assistant-setup'
import type { AiSupportState } from '../src/shared/ai-support'

const state = (runtime: AiSupportState['runtime'], modelReady = false): AiSupportState => ({
  runtime,
  modelReady,
  busy: null,
  turns: [],
  message: '',
})
function fixture(platform = 'darwin', maxWaitMs = 3000) {
  let local = state('missing'),
    setupTime = 0
  const changes: string[] = []
  const dependencies = {
    platform,
    check: vi.fn(async () => local),
    downloadModel: vi.fn(async () => {
      local = state('available', true)
      return local
    }),
    cancelModel: vi.fn(),
    prepareInstaller: vi.fn(
      async (_signal: AbortSignal, progress: (completed: number, total: number) => void) => {
        progress(5, 10)
        progress(10, 10)
        return '/synthetic/installer'
      },
    ),
    openInstaller: vi.fn(async () => {}),
    startOllama: vi.fn(async () => false),
    changed: () => {
      changes.push(setup.state().stage)
    },
    wait: vi.fn(async (ms: number, _signal: AbortSignal) => {
      setupTime += ms
      local = state('available')
    }),
    now: () => setupTime,
    maxWaitMs,
  }
  const setup = createAssistantSetup(dependencies)
  return {
    setup,
    dependencies,
    changes,
    advance: (ms: number) => {
      setupTime += ms
    },
    local: (next: AiSupportState) => {
      local = next
    },
  }
}
it('guides Windows and Mac from one click through installer, automatic detection and model download', async () => {
  for (const platform of ['win32', 'darwin']) {
    const { setup, dependencies: d, changes } = fixture(platform)
    expect(d.prepareInstaller).not.toHaveBeenCalled()
    await setup.start()
    expect(changes).toEqual(
      expect.arrayContaining([
        'downloading-installer',
        'opening-installer',
        'waiting-for-ollama',
        'downloading-model',
        'ready',
      ]),
    )
    expect(d.openInstaller).toHaveBeenCalledWith('/synthetic/installer', expect.any(AbortSignal))
    expect(d.downloadModel).toHaveBeenCalledTimes(1)
    expect(setup.state().stage).toBe('ready')
    expect(setup.running()).toBe(false)
  }
})
it('skips existing runtime/model and opens an already-installed app without a new installer', async () => {
  const ready = fixture()
  ready.local(state('available', true))
  await ready.setup.start()
  expect(ready.dependencies.prepareInstaller).not.toHaveBeenCalled()
  expect(ready.dependencies.downloadModel).not.toHaveBeenCalled()
  const model = fixture()
  model.local(state('available'))
  await model.setup.start()
  expect(model.dependencies.prepareInstaller).not.toHaveBeenCalled()
  expect(model.dependencies.downloadModel).toHaveBeenCalledTimes(1)
  const app = fixture()
  app.dependencies.startOllama.mockResolvedValue(true)
  await app.setup.start()
  expect(app.dependencies.prepareInstaller).not.toHaveBeenCalled()
  expect(app.setup.state().stage).toBe('ready')
})
it('pauses on close/cancel, avoids overlapping work, and ignores late installer completion', async () => {
  const { setup, dependencies: d } = fixture()
  let finish!: (value: string) => void
  d.prepareInstaller.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve
      }),
  )
  const pending = setup.start()
  await vi.waitFor(() => expect(d.prepareInstaller).toHaveBeenCalledTimes(1))
  await setup.start()
  setup.cancel()
  finish('/synthetic/installer')
  await pending
  expect(d.openInstaller).not.toHaveBeenCalled()
  expect(d.downloadModel).not.toHaveBeenCalled()
  expect(setup.state().stage).toBe('paused')
  await setup.start()
  expect(setup.state().stage).toBe('ready')
})
it('reports installation timeout and model failure honestly, then allows retry', async () => {
  const timeout = fixture()
  timeout.dependencies.check.mockResolvedValue(state('missing'))
  timeout.dependencies.wait.mockImplementation(async () => {
    timeout.advance(2000)
  })
  await timeout.setup.start()
  expect(timeout.setup.state()).toMatchObject({
    stage: 'error',
    error: expect.stringContaining('not running yet'),
  })
  expect(timeout.dependencies.downloadModel).not.toHaveBeenCalled()
  const failed = fixture()
  failed.local(state('available'))
  failed.dependencies.downloadModel.mockResolvedValueOnce({
    ...state('available'),
    error: 'Model download interrupted.',
  })
  await failed.setup.start()
  expect(failed.setup.state()).toMatchObject({
    stage: 'error',
    error: 'Model download interrupted.',
  })
  await failed.setup.start()
  expect(failed.setup.state().stage).toBe('ready')
})
it('gives Windows recovery steps after 15 seconds and keeps detecting a slow startup', async () => {
  const { setup, dependencies: d, advance, local } = fixture('win32', 60000)
  d.startOllama.mockResolvedValue(true)
  const messages: string[] = []
  d.wait.mockImplementation(async (ms) => {
    messages.push(setup.state().message)
    advance(ms)
    if (messages.length === 11) local(state('available'))
  })
  await setup.start()
  expect(messages[9]).toContain('Ollama found')
  expect(messages[10]).toContain('system tray')
  expect(setup.state().stage).toBe('ready')
  expect(d.openInstaller).not.toHaveBeenCalled()
  expect(d.downloadModel).toHaveBeenCalledTimes(1)
})
it('rechecks an installed Windows app without another installer or overlapping model downloads', async () => {
  const { setup, dependencies: d, local } = fixture('win32')
  d.startOllama.mockResolvedValueOnce(false).mockResolvedValue(true)
  d.wait.mockImplementation(
    (_ms: number, signal: AbortSignal) =>
      new Promise<void>((_, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason), { once: true })
      }),
  )
  const pending = setup.start()
  await vi.waitFor(() => expect(setup.state().message).toContain('Ollama found'))
  expect(setup.state().installerAvailable).toBe(false)
  await setup.reopen()
  expect(d.openInstaller).toHaveBeenCalledTimes(1)
  setup.recheck()
  await vi.waitFor(() => expect(setup.state().message).toContain('system tray'))
  local(state('available'))
  setup.recheck()
  setup.recheck()
  await pending
  expect(setup.state().stage).toBe('ready')
  expect(d.downloadModel).toHaveBeenCalledTimes(1)
  expect(d.prepareInstaller).toHaveBeenCalledTimes(1)
})
it('does not offer another install when a local service answers with an error', async () => {
  const { setup, dependencies: d, local } = fixture('win32')
  local({ ...state('unknown'), message: 'Could not read the local model list.' })
  await setup.start()
  expect(setup.state()).toMatchObject({
    stage: 'error',
    error: expect.stringContaining('model list'),
  })
  expect(d.prepareInstaller).not.toHaveBeenCalled()
  expect(d.downloadModel).not.toHaveBeenCalled()
  local(state('available', true))
  await setup.start()
  expect(setup.state().stage).toBe('ready')
})

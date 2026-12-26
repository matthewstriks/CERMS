import { beforeEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ execute: vi.fn(), exists: vi.fn(), write: vi.fn() }))
vi.mock('node:child_process', () => ({ execFile: mock.execute }))
vi.mock('node:fs', () => ({ existsSync: mock.exists }))
vi.mock('node:fs/promises', () => ({ writeFile: mock.write }))
import { markOllamaInstaller, startInstalledOllama } from '../src/main/ollama-runtime'
const path = `/synthetic/${'a'.repeat(64)}-Ollama.dmg`
beforeEach(() => {
  mock.execute
    .mockReset()
    .mockImplementation((_file, _args, _options, callback) => callback(null, '', ''))
  mock.exists.mockReset().mockReturnValue(false)
  mock.write.mockReset().mockResolvedValue(undefined)
})
it('marks only verified installer names as internet downloads and never removes macOS quarantine', async () => {
  await markOllamaInstaller(path, 'darwin')
  expect(mock.execute).toHaveBeenCalledWith(
    '/usr/bin/xattr',
    ['-w', 'com.apple.quarantine', expect.stringContaining('CERMS;'), path],
    { timeout: 10000 },
    expect.any(Function),
  )
  const windowsPath = `/synthetic/${'b'.repeat(64)}-OllamaSetup.exe`
  await markOllamaInstaller(windowsPath, 'win32')
  expect(mock.write).toHaveBeenCalledWith(
    `${windowsPath}:Zone.Identifier`,
    expect.stringContaining('ZoneId=3'),
  )
  await expect(markOllamaInstaller('/synthetic/other.exe', 'win32')).rejects.toThrow('Unverified')
  expect(mock.execute).toHaveBeenCalledTimes(1)
})
it('opens known installed GUI locations only, without invoking a shell or command prompt', async () => {
  const open = vi.fn(async () => '')
  expect(await startInstalledOllama('darwin', open)).toBe(false)
  expect(open).not.toHaveBeenCalled()
  mock.exists.mockImplementation((path) => path === '/Applications/Ollama.app')
  expect(await startInstalledOllama('darwin', open)).toBe(true)
  expect(open).toHaveBeenCalledWith('/Applications/Ollama.app')
  expect(mock.execute).not.toHaveBeenCalled()
})

import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  allowedInstallerRedirect,
  installerAsset,
  ollamaReleaseEndpoint,
  prepareOllamaInstaller,
} from '../src/main/ollama-installer'

let directory: string
const bytes = Buffer.from('synthetic installer bytes; never executed')
const digest = `sha256:${createHash('sha256').update(bytes).digest('hex')}`
const asset = (platform = 'win32') => ({
  name: platform === 'win32' ? 'OllamaSetup.exe' : 'Ollama.dmg',
  url: `https://github.com/ollama/ollama/releases/download/v0.0.1/${platform === 'win32' ? 'OllamaSetup.exe' : 'Ollama.dmg'}`,
  digest,
  size: bytes.length,
})
const release = (platform = 'win32') => {
  const a = asset(platform)
  return new Response(
    JSON.stringify({
      assets: [{ name: a.name, browser_download_url: a.url, size: a.size, digest: a.digest }],
    }),
  )
}
const signal = () => new AbortController().signal
beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'cerms-installer-'))
})
afterEach(async () => {
  await rm(directory, { recursive: true, force: true })
})

it('downloads only official per-platform assets, verifies bytes and reuses a verified installer offline', async () => {
  for (const platform of ['win32', 'darwin']) {
    const request = vi.fn<typeof fetch>(async (url, options) => {
      expect(options?.credentials).toBe('omit')
      if (url === ollamaReleaseEndpoint) {
        expect(options?.redirect).toBe('error')
        return release(platform)
      }
      expect(url).toBe(asset(platform).url)
      expect(options?.redirect).toBe('manual')
      return new Response(bytes)
    })
    const progress = vi.fn(), downloaded = vi.fn()
    const path = await prepareOllamaInstaller({
      downloaded,
      directory,
      platform,
      signal: signal(),
      progress,
      request,
    })
    expect(await readFile(path)).toEqual(bytes)
    expect(downloaded).toHaveBeenCalledOnce()
    expect(progress).toHaveBeenLastCalledWith(bytes.length, bytes.length)
    const offline = vi.fn<typeof fetch>(async () => {
      throw Error('offline')
    })
    expect(
      await prepareOllamaInstaller({
        downloaded,
        directory,
        platform,
        signal: signal(),
        progress,
        request: offline,
      }),
    ).toBe(path)
    expect(offline).not.toHaveBeenCalled()
    expect(downloaded).toHaveBeenCalledOnce()
  }
})

it('resumes partial bytes with Range and verifies the complete checksum', async () => {
  await writeFile(join(directory, 'win32.json'), JSON.stringify(asset()))
  const partial = join(directory, `${digest.slice(7)}-OllamaSetup.exe.part`)
  await writeFile(partial, bytes.subarray(0, 10))
  const request = vi.fn<typeof fetch>(async (_url, options) => {
    expect(options?.headers).toEqual({ Range: 'bytes=10-' })
    return new Response(bytes.subarray(10), {
      status: 206,
      headers: { 'content-range': `bytes 10-${bytes.length - 1}/${bytes.length}` },
    })
  })
  const path = await prepareOllamaInstaller({
    directory,
    platform: 'win32',
    signal: signal(),
    progress: () => {},
    request,
  })
  expect(await readFile(path)).toEqual(bytes)
  expect(request).toHaveBeenCalledTimes(1)
})

it('restarts cleanly if Range is ignored and never accepts corrupt, incomplete or oversized bytes', async () => {
  await writeFile(join(directory, 'win32.json'), JSON.stringify(asset()))
  const partial = join(directory, `${digest.slice(7)}-OllamaSetup.exe.part`)
  await writeFile(partial, bytes.subarray(0, 10))
  const prepare = (body: Buffer) =>
    prepareOllamaInstaller({
      directory,
      platform: 'win32',
      signal: signal(),
      progress: () => {},
      request: async () => new Response(new Uint8Array(body)),
    })
  expect(await readFile(await prepare(bytes))).toEqual(bytes)
  await rm(join(directory, `${digest.slice(7)}-OllamaSetup.exe`))
  await expect(prepare(Buffer.alloc(bytes.length))).rejects.toThrow('pass verification')
  await expect(readFile(partial)).rejects.toThrow()
  await expect(prepare(bytes.subarray(0, 5))).rejects.toThrow('interrupted')
  await expect(prepare(Buffer.alloc(bytes.length + 1))).rejects.toThrow('verified size')
})

it('rejects untrusted release URLs/digests, redirects and invalid resume ranges', async () => {
  for (const bad of [
    { ...asset(), url: 'https://github.com/other/ollama/releases/download/v0.0.1/OllamaSetup.exe' },
    { ...asset(), digest: '' },
    { ...asset(), name: 'script.ps1' },
    { ...asset(), size: -1 },
  ])
    expect(() => installerAsset(bad, 'win32')).toThrow('verified')
  expect(() => installerAsset(asset(), 'linux')).toThrow()
  for (const target of [
    'http://release-assets.githubusercontent.com/github-production-release-asset/1',
    'https://evil.test/install.exe',
    'https://github.com/other/ollama/file.exe',
    'file:///tmp/install.exe',
    'https://user:pass@release-assets.githubusercontent.com/github-production-release-asset/1',
  ])
    expect(allowedInstallerRedirect(target, asset().url)).toBe(false)
  expect(
    allowedInstallerRedirect(
      'https://release-assets.githubusercontent.com/github-production-release-asset/1/file?signature=synthetic',
      asset().url,
    ),
  ).toBe(true)
  await writeFile(join(directory, 'win32.json'), JSON.stringify(asset()))
  const prepare = (request: typeof fetch) =>
    prepareOllamaInstaller({
      directory,
      platform: 'win32',
      signal: signal(),
      progress: () => {},
      request,
    })
  const redirected = vi.fn<typeof fetch>(
    async () =>
      new Response(null, { status: 302, headers: { location: 'https://evil.test/install.exe' } }),
  )
  await expect(prepare(redirected)).rejects.toThrow('unverified location')
  expect(redirected).toHaveBeenCalledTimes(1)
  await expect(
    prepare(
      async () =>
        new Response(bytes, {
          status: 206,
          headers: { 'content-range': `bytes 1-${bytes.length}/${bytes.length}` },
        }),
    ),
  ).rejects.toThrow('resumed')
})

it('keeps interrupted partials for retry and never returns an installer after cancellation', async () => {
  const controller = new AbortController()
  let reads = 0
  await expect(
    prepareOllamaInstaller({
      directory,
      platform: 'darwin',
      signal: controller.signal,
      progress: (completed) => {
        if (completed > 0) controller.abort()
      },
      request: async (url) => {
        if (url === ollamaReleaseEndpoint) return release('darwin')
        return new Response(
          new ReadableStream({
            pull(stream) {
              if (++reads === 1) stream.enqueue(bytes.subarray(0, 10))
              else stream.error(new DOMException('Canceled', 'AbortError'))
            },
          }),
        )
      },
    }),
  ).rejects.toThrow()
  const partial = join(directory, `${digest.slice(7)}-Ollama.dmg.part`)
  expect((await readFile(partial)).length).toBeLessThan(bytes.length)
})

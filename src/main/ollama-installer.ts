import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, open, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

export const ollamaReleaseEndpoint = 'https://api.github.com/repos/ollama/ollama/releases/latest'
interface InstallerAsset {
  name: 'OllamaSetup.exe' | 'Ollama.dmg'
  url: string
  size: number
  digest: string
}
export function installerAsset(value: unknown, platform: string): InstallerAsset {
  const expected =
    platform === 'win32' ? 'OllamaSetup.exe' : platform === 'darwin' ? 'Ollama.dmg' : null
  const a = value as InstallerAsset | undefined
  if (
    !expected ||
    !a ||
    a.name !== expected ||
    typeof a.url !== 'string' ||
    !new RegExp(
      `^https://github\\.com/ollama/ollama/releases/download/v[0-9]+\\.[0-9]+\\.[0-9]+(?:-[a-zA-Z0-9.-]+)?/${expected.replace('.', '\\.')}$`,
    ).test(a.url) ||
    !Number.isSafeInteger(a.size) ||
    a.size <= 0 ||
    a.size > 8 * 1024 ** 3 ||
    typeof a.digest !== 'string' ||
    !/^sha256:[a-f0-9]{64}$/.test(a.digest)
  )
    throw new Error('The official installer information could not be verified. Please retry setup.')
  return { name: a.name, url: a.url, size: a.size, digest: a.digest }
}
export function allowedInstallerRedirect(value: string, source: string): boolean {
  try {
    const url = new URL(value)
    return (
      url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      !url.port &&
      !url.hash &&
      (url.href === source ||
        (url.hostname === 'release-assets.githubusercontent.com' &&
          url.pathname.startsWith('/github-production-release-asset/')))
    )
  } catch {
    return false
  }
}
async function hashFile(path: string, signal: AbortSignal) {
  const hash = createHash('sha256')
  const stream = createReadStream(path, { signal })
  for await (const chunk of stream) hash.update(chunk)
  return `sha256:${hash.digest('hex')}`
}
/** Fixed official release metadata + full SHA-256 verification, with resumable private cache. */
export async function prepareOllamaInstaller({
  directory,
  platform,
  signal,
  progress,
  request = fetch,
  downloaded,
}: {
  directory: string
  platform: string
  signal: AbortSignal
  progress(completed: number, total: number): void
  request?: typeof fetch
  downloaded?(): void
}): Promise<string> {
  if (platform !== 'win32' && platform !== 'darwin')
    throw new Error('Setup is available on Windows and Mac.')
  await mkdir(directory, { recursive: true, mode: 0o700 })
  const manifestPath = join(directory, `${platform}.json`)
  let asset: InstallerAsset | undefined
  try {
    if ((await stat(manifestPath)).size < 16384)
      asset = installerAsset(JSON.parse(await readFile(manifestPath, 'utf8')), platform)
  } catch {
    /* No previously selected verified release. */
  }
  if (!asset) {
    const response = await request(ollamaReleaseEndpoint, {
      redirect: 'error',
      credentials: 'omit',
      signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
      headers: { Accept: 'application/vnd.github+json' },
    })
    const declared = Number(response.headers.get('content-length'))
    if (!response.ok || declared > 2 * 1024 * 1024 || !response.body) {
      await response.body?.cancel()
      throw new Error(
        'The Ollama download service is unavailable. Check your internet connection and choose Retry setup.',
      )
    }
    const reader = response.body.getReader(),
      chunks: Uint8Array[] = []
    let bytes = 0
    try {
      while (true) {
        const { value, done } = await reader.read()
        if (done) break
        bytes += value.byteLength
        if (bytes > 2 * 1024 * 1024)
          throw new Error('The installer information is too large. Retry setup.')
        chunks.push(value)
      }
    } finally {
      await reader.cancel().catch(() => {})
    }
    const release = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (release.draft || release.prerelease || !Array.isArray(release.assets))
      throw new Error('A verified Ollama installer is not available. Retry setup later.')
    const raw = release.assets.find(
      (item: { name?: unknown }) =>
        item?.name === (platform === 'win32' ? 'OllamaSetup.exe' : 'Ollama.dmg'),
    )
    asset = installerAsset(
      { name: raw?.name, url: raw?.browser_download_url, size: raw?.size, digest: raw?.digest },
      platform,
    )
    await writeFile(`${manifestPath}.tmp`, JSON.stringify(asset), { mode: 0o600 })
    await rename(`${manifestPath}.tmp`, manifestPath)
  }
  const file = join(directory, `${asset.digest.slice(7)}-${asset.name}`),
    partial = `${file}.part`
  signal.throwIfAborted()
  if (
    await stat(file).then(
      (s) => s.size === asset!.size,
      () => false,
    )
  ) {
    progress(asset.size, asset.size)
    if ((await hashFile(file, signal)) === asset.digest) return file
    await rm(file, { force: true })
  }
  let offset = await stat(partial).then(
    (s) => s.size,
    () => 0,
  )
  if (offset > asset.size) {
    await rm(partial, { force: true })
    offset = 0
  }
  if (offset < asset.size) {
    let url = asset.url,
      response: Response | undefined
    const downloadSignal = AbortSignal.any([signal, AbortSignal.timeout(60 * 60 * 1000)])
    for (let hop = 0; hop < 4; hop++) {
      if (!allowedInstallerRedirect(url, asset.url))
        throw new Error('The installer download redirected to an unverified location. Retry setup.')
      response = await request(url, {
        redirect: 'manual',
        credentials: 'omit',
        signal: downloadSignal,
        headers: offset ? { Range: `bytes=${offset}-` } : {},
      })
      if (![301, 302, 303, 307, 308].includes(response.status)) break
      const next = response.headers.get('location')
      await response.body?.cancel()
      if (!next) throw new Error('The installer download could not be located. Retry setup.')
      url = new URL(next, url).href
      response = undefined
    }
    if (!response?.ok || !response.body) {
      await response?.body?.cancel()
      throw new Error(
        'The Ollama installer could not be downloaded. Check your internet connection and retry.',
      )
    }
    if (response.status === 206) {
      const range = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(response.headers.get('content-range') ?? '')
      if (
        !range ||
        Number(range[1]) !== offset ||
        Number(range[2]) !== asset.size - 1 ||
        Number(range[3]) !== asset.size
      ) {
        await response.body.cancel()
        throw new Error('The resumed installer download could not be verified. Retry setup.')
      }
    } else if (response.status === 200) offset = 0
    else {
      await response.body.cancel()
      throw new Error('The installer download returned an unexpected response. Retry setup.')
    }
    const handle = await open(partial, offset ? 'a' : 'w', 0o600),
      reader = response.body.getReader()
    let completed = offset,
      lastProgress = 0
    progress(completed, asset.size)
    try {
      while (true) {
        signal.throwIfAborted()
        const { value, done } = await reader.read()
        if (done) break
        if (completed + value.byteLength > asset.size)
          throw new Error('The installer download exceeded its verified size. Retry setup.')
        let written = 0
        while (written < value.byteLength) {
          const result = await handle.write(value, written, value.byteLength - written)
          if (!result.bytesWritten)
            throw new Error('The installer could not be saved. Check free disk space.')
          written += result.bytesWritten
        }
        completed += value.byteLength
        if (Date.now() - lastProgress > 200 || completed === asset.size) {
          lastProgress = Date.now()
          progress(completed, asset.size)
        }
      }
    } finally {
      await reader.cancel().catch(() => {})
      await handle.close()
    }
  }
  signal.throwIfAborted()
  if ((await stat(partial)).size !== asset.size)
    throw new Error('The installer download was interrupted. Choose Retry setup to resume.')
  progress(asset.size, asset.size)
  if ((await hashFile(partial, signal)) !== asset.digest) {
    await rm(partial, { force: true })
    throw new Error(
      'The installer download did not pass verification. Choose Retry setup for a fresh download.',
    )
  }
  signal.throwIfAborted()
  await rename(partial, file)
  if (offset < asset.size && !signal.aborted) downloaded?.()
  return file
}

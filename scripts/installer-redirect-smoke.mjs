// Real Chromium redirects with synthetic installer bytes, served only over loopback.
import { _electron as electron } from 'playwright'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { createHash } from 'node:crypto'
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { build } from 'esbuild'

const dir = await mkdtemp(join(tmpdir(), 'cerms-native-redirect-'))
const bytes = Buffer.alloc(128 * 1024, 'synthetic installer; never opened ')
const digest = `sha256:${createHash('sha256').update(bytes).digest('hex')}`
let mode = 'safe',
  platform = 'win32'
const calls = []
const assetUrl = () =>
  `https://github.com/ollama/ollama/releases/download/v0.0.1/${platform === 'win32' ? 'OllamaSetup.exe' : 'Ollama.dmg'}`
const delivery =
  'https://release-assets.githubusercontent.com/github-production-release-asset/1/fixture?signature=synthetic'
const server = createServer((req, res) => {
  calls.push({
    path: req.url,
    range: req.headers.range,
    cookie: req.headers.cookie,
    authorization: req.headers.authorization,
  })
  if (req.url === '/metadata') {
    res.setHeader('Content-Type', 'application/json')
    res.end(
      JSON.stringify({
        assets: [
          {
            name: platform === 'win32' ? 'OllamaSetup.exe' : 'Ollama.dmg',
            browser_download_url: assetUrl(),
            size: bytes.length,
            digest,
          },
        ],
      }),
    )
  } else if (req.url === '/asset') {
    res.writeHead(302, {
      location: mode === 'hostile' ? 'https://untrusted.invalid/installer.exe' : delivery,
    })
    res.end()
  } else if (req.url === '/delivery') {
    if (mode === 'loop') {
      res.writeHead(307, { location: delivery })
      res.end()
      return
    }
    const offset = Number(/^bytes=(\d+)-$/.exec(req.headers.range ?? '')?.[1] ?? 0)
    const body = bytes.subarray(offset)
    res.writeHead(offset ? 206 : 200, {
      'content-length': body.length,
      ...(offset ? { 'content-range': `bytes ${offset}-${bytes.length - 1}/${bytes.length}` } : {}),
    })
    if (mode === 'slow') {
      res.write(body.subarray(0, 1024))
      const timer = setTimeout(() => res.end(body.subarray(1024)), 10000)
      res.once('close', () => clearTimeout(timer))
    } else res.end(mode === 'corrupt' ? Buffer.alloc(body.length) : body)
  } else {
    res.writeHead(404)
    res.end()
  }
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const origin = `http://127.0.0.1:${server.address().port}`
let app
try {
  await build({
    stdin: {
      contents:
        "export { createInstallerRequest } from './src/main/installer-request'; export { prepareOllamaInstaller } from './src/main/ollama-installer';",
      resolveDir: process.cwd(),
      loader: 'ts',
    },
    outfile: join(dir, 'domain.cjs'),
    bundle: true,
    platform: 'node',
    format: 'cjs',
    logLevel: 'silent',
  })
  await writeFile(
    join(dir, 'package.json'),
    JSON.stringify({ name: 'installer-redirect-fixture', version: '0.0.0', main: 'bootstrap.cjs' }),
  )
  await writeFile(
    join(dir, 'bootstrap.cjs'),
    `
    const {app,session}=require('electron');
    app.setPath('userData',${JSON.stringify(join(dir, 'profile'))});
    global.fixtureDomain=require('./domain.cjs');
    app.whenReady().then(()=>{
      session.defaultSession.webRequest.onBeforeRequest((details,done)=>done({cancel:!details.url.startsWith(${JSON.stringify(origin + '/')})}));
      global.fixtureReady=true;
    });
  `,
  )
  const env = { ...process.env }
  delete env.ELECTRON_RUN_AS_NODE
  app = await electron.launch({ args: [dir, '--mute-audio'], env, timeout: 20000 })
  await app.evaluate(async () => {
    while (!globalThis.fixtureReady) await new Promise((r) => setTimeout(r, 10))
  })
  const oldError = await app.evaluate(async ({ net }, origin) => {
    try {
      const response = await net.fetch(origin + '/asset', { redirect: 'manual' })
      return `Unexpected response ${response.status}`
    } catch (e) {
      return e.message
    }
  }, origin)
  assert.match(
    oldError,
    /redirect was cancelled/i,
    'Reproduce the reported failure with the previous Electron fetch transport',
  )
  async function prepare(directory, cancel = false) {
    return app.evaluate(
      async ({ net }, { origin, directory, platform, cancel }) => {
        const { createInstallerRequest, prepareOllamaInstaller } = globalThis.fixtureDomain
        const signal = new AbortController()
        const request = createInstallerRequest((options) => {
          const u = new URL(options.url)
          const path =
            u.hostname === 'api.github.com'
              ? '/metadata'
              : u.hostname === 'github.com'
                ? '/asset'
                : u.hostname === 'release-assets.githubusercontent.com'
                  ? '/delivery'
                  : null
          if (!path) throw Error('Unexpected external destination in isolated test')
          const client = net.request({ ...options, url: origin + path })
          globalThis.fixtureEvents ??= []
          for (const event of ['finish', 'redirect', 'response', 'error', 'abort', 'close'])
            client.on(event, (value) =>
              globalThis.fixtureEvents.push({
                path,
                event,
                value:
                  value instanceof Error ? value.message : typeof value === 'number' ? value : '',
              }),
            )
          return client
        })
        try {
          const path = await prepareOllamaInstaller({
            directory,
            platform,
            signal: signal.signal,
            request,
            progress: (completed) => {
              if (cancel && completed > 0) signal.abort()
            },
          })
          return { path }
        } catch (e) {
          return { error: e.message, name: e.name }
        }
      },
      { origin, directory, platform, cancel },
    )
  }
  for (platform of ['win32', 'darwin']) {
    mode = 'safe'
    const cache = join(dir, platform),
      start = calls.length
    const result = await prepare(cache)
    assert.ok(result.path, result.error)
    assert.deepEqual(await readFile(result.path), bytes)
    assert.deepEqual(
      calls.slice(start).map((c) => c.path),
      ['/metadata', '/asset', '/delivery'],
    )
    await rm(result.path)
    await writeFile(result.path + '.part', bytes.subarray(0, 4096))
    const resumed = await prepare(cache)
    assert.ok(resumed.path, resumed.error)
    assert.equal(calls.at(-1).range, 'bytes=4096-')
    assert.equal(calls.at(-2).range, 'bytes=4096-')
    assert.deepEqual(await readFile(resumed.path), bytes)
    const count = calls.length
    assert.equal((await prepare(cache)).path, resumed.path)
    assert.equal(calls.length, count, 'Verified cache reuse must not request the network')
  }
  platform = 'win32'
  for (const [test, expected] of [
    ['hostile', /unverified location/],
    ['loop', /could not be downloaded/],
    ['corrupt', /pass verification/],
    ['slow', /cancel|abort/i],
  ]) {
    mode = test
    const before = calls.length,
      result = await prepare(join(dir, test), test === 'slow')
    assert.match(result.error, expected)
    if (test === 'hostile')
      assert.deepEqual(
        calls.slice(before).map((c) => c.path),
        ['/metadata', '/asset'],
      )
    if (test === 'loop') assert.equal(calls.length - before, 5, 'Bound redirect chains')
    const cached = join(dir, test, `${digest.slice(7)}-OllamaSetup.exe`)
    await assert.rejects(readFile(cached), 'Failed/canceled installer is never finalized')
  }
  assert.ok(
    calls.every((c) => !c.cookie && !c.authorization),
    'No cookies or authentication forwarded',
  )
  console.log(
    'Native installer redirect regression passed: reproduced previous Electron cancellation; Windows/Mac redirects, Range resume, SHA-256 verification, cache reuse, hostile/loop redirects, corruption and streaming cancellation. Loopback synthetic bytes only; no installers opened.',
  )
} catch (error) {
  console.log(
    'Loopback paths:',
    calls.map((c) => c.path),
  )
  if (app) console.log('Native fixture events:', await app.evaluate(() => globalThis.fixtureEvents))
  throw error
} finally {
  await app?.close()
  server.closeAllConnections()
  await new Promise((resolve) => server.close(resolve))
  await rm(dir, { recursive: true, force: true })
}

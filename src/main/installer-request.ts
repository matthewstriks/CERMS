import { Readable } from 'node:stream'
import type { ClientRequest, ClientRequestConstructorOptions } from 'electron'

/**
 * GET-only bridge for the installer downloader. Electron's fetch cancels manual
 * redirects instead of returning their status/Location. Expose those responses
 * without following them, so the downloader can validate every next destination.
 * Keep Chromium networking for system proxy support and bounded streaming.
 */
export function createInstallerRequest(
  request: (options: ClientRequestConstructorOptions) => ClientRequest,
): typeof fetch {
  return async (input, init = {}) => {
    if (
      (typeof input !== 'string' && !(input instanceof URL)) ||
      (init.method && init.method !== 'GET') ||
      init.body ||
      !['manual', 'error'].includes(init.redirect ?? '') ||
      init.credentials !== 'omit'
    )
      throw Error('Invalid installer download request.')
    const signal = init.signal
    signal?.throwIfAborted()
    return new Promise<Response>((resolve, reject) => {
      const client = request({
        url: String(input),
        method: 'GET',
        redirect: init.redirect,
        credentials: 'omit',
        headers: Object.fromEntries(new Headers(init.headers)),
      })
      let settled = false,
        complete = false,
        stream: Readable | undefined
      const cleanup = () => signal?.removeEventListener('abort', abort)
      const fail = (error: Error) => {
        if (!settled) {
          settled = true
          reject(error)
        }
        if (stream && !stream.destroyed) stream.destroy(error)
      }
      const abort = () => {
        fail(new DOMException('Installer download canceled.', 'AbortError'))
        cleanup()
        client.abort()
      }
      client.on('error', (error) => {
        fail(error)
        cleanup()
      })
      client.on('abort', () => {
        fail(new DOMException('Installer download canceled.', 'AbortError'))
        cleanup()
      })
      // ClientRequest's writable side can emit close immediately after end(),
      // before response/redirect. Track the response and abort/error instead.
      client.on('redirect', (status, _method, location) => {
        if (settled) return
        if (init.redirect !== 'manual') {
          fail(Error('The official installer information redirected unexpectedly. Retry setup.'))
        } else {
          // Never call followRedirect: the caller checks Location before a new GET.
          settled = true
          resolve(new Response(null, { status, headers: { location } }))
        }
        cleanup()
        client.abort()
      })
      client.on('response', (incoming) => {
        if (settled) {
          client.abort()
          return
        }
        try {
          // Electron's IncomingMessage is a Node Readable at runtime, although its
          // public type lists only the event API. toWeb preserves backpressure.
          stream = incoming as unknown as Readable
          stream.once('end', () => {
            complete = true
            cleanup()
          })
          stream.once('aborted', () =>
            fail(Error('The installer download was interrupted. Retry setup.')),
          )
          stream.once('close', () => {
            if (!complete) client.abort()
            cleanup()
          })
          const headers = new Headers()
          for (const [key, value] of Object.entries(incoming.headers))
            for (const entry of Array.isArray(value) ? value : [value]) headers.append(key, entry)
          const body = Readable.toWeb(stream, {
            strategy: { highWaterMark: 64 * 1024, size: (chunk) => chunk.byteLength },
          }) as ReadableStream<Uint8Array>
          const response = new Response(body, { status: incoming.statusCode, headers })
          settled = true
          resolve(response)
        } catch (error) {
          fail(error instanceof Error ? error : Error('The installer response could not be read.'))
          client.abort()
        }
      })
      signal?.addEventListener('abort', abort, { once: true })
      if (signal?.aborted) abort()
      else client.end()
    })
  }
}

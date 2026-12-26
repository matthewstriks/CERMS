// GUI fixture only. Turn mocked fetch replies into Electron-style request events.
const { EventEmitter } = require('node:events')
const { Readable } = require('node:stream')
module.exports = (net) => {
  const nativeRequest = net.request.bind(net)
  return (options) => {
    if (String(options.url).startsWith('file:')) return nativeRequest(options)
    if (
      !/^https:\/\/(?:api\.github\.com\/repos\/ollama\/ollama\/releases\/latest|github\.com\/ollama\/ollama\/releases\/download\/|release-assets\.githubusercontent\.com\/github-production-release-asset\/)/.test(
        options.url,
      )
    )
      throw Error('Unexpected installer request in isolated GUI fixture')
    const client = new EventEmitter()
    let incoming,
      aborted = false
    client.abort = () => {
      if (aborted) return
      aborted = true
      incoming?.destroy()
      queueMicrotask(() => client.emit('abort'))
    }
    client.end = () => {
      client.emit('finish')
      client.emit('close') // Current Electron closes its writable side before response.
      void (async () => {
        const reply = await net.fetch(options.url, options)
        if (aborted) return
        if ([301, 302, 303, 307, 308].includes(reply.status)) {
          client.emit('redirect', reply.status, 'GET', reply.headers.get('location'), {})
          return
        }
        incoming = reply.body ? Readable.fromWeb(reply.body) : Readable.from([])
        Object.assign(incoming, {
          statusCode: reply.status,
          headers: Object.fromEntries(reply.headers),
        })
        incoming.on('error', (error) => client.emit('error', error))
        client.emit('response', incoming)
      })().catch((error) => client.emit('error', error))
    }
    return client
  }
}

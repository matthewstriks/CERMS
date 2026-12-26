import test from 'node:test'
import assert from 'node:assert/strict'
import { desktopIncident } from './desktop-incident.mjs'
import { posFixture } from '../scripts/fixtures/pos-server.mjs'

function fixture() {
  const { deps, docs } = posFixture(),
    sent = []
  let now = Date.now()
  const request = {
    rawRequest: { ip: '203.0.113.2' },
    data: {
      id: '10000000-0000-4000-8000-000000000001',
      at: now,
      reason: 'crashed',
      window: 'workspace',
      exitCode: 7,
      seconds: 0,
      version: '5.0.0-alpha.13',
      electron: '40.0.0',
      platform: 'win32',
      arch: 'x64',
    },
  }
  const call = (
    send = async (m) => {
      sent.push(m)
      return { accepted: m.to }
    },
  ) => desktopIncident(request, { ...deps, send, now: () => now })
  return { request, call, sent, docs, advance: () => (now += 310000) }
}
test('anonymous incident has a single private destination and deduplicates lost responses', async () => {
  const f = fixture()
  assert.equal((await f.call()).status, 'sent')
  assert.equal((await f.call()).status, 'sent')
  assert.equal(f.sent.length, 1)
  assert.deepEqual(f.sent[0].to, ['matthew@rocmtssolutions.com'])
  assert.match(f.sent[0].text, /Window crash/)
  assert.ok(!f.sent[0].attachments)
  f.request.data.window = 'support'
  await assert.rejects(f.call(), { code: 'already-exists' })
})
test('rejects extra details, injection and arbitrary destinations before writes', async () => {
  for (const extra of [
    { logs: ['sensitive'] },
    { to: 'other@example.test' },
    { reason: 'custom' },
    { window: 'a name' },
    { version: '0.0.1\nsecret' },
    { id: 'bad/id' },
  ]) {
    const f = fixture(),
      count = f.docs.size
    Object.assign(f.request.data, extra)
    await assert.rejects(f.call(), { code: 'invalid-argument' })
    assert.equal(f.sent.length, 0)
    assert.equal(f.docs.size, count)
  }
})
test('delivery failure waits for lease expiry, then retries with stable message id', async () => {
  const f = fixture()
  Object.assign(f.request.data, { reason: 'unresponsive', seconds: 15, exitCode: null })
  let id
  await assert.rejects(
    f.call(async (m) => {
      id = m.messageId
      throw Error('offline')
    }),
  )
  assert.equal((await f.call()).status, 'pending')
  f.advance()
  assert.equal((await f.call()).status, 'sent')
  assert.equal(f.sent[0].messageId, id)
  assert.match(f.sent[0].text, /15 seconds/)
})
test('excess reports wait for a later window', async () => {
  const f = fixture()
  f.docs.set('desktopIncidentLimits/global', { start: Date.now(), count: 300 })
  assert.equal((await f.call()).status, 'pending')
  assert.equal(f.sent.length, 0)
})

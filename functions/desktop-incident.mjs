import { createHash, randomUUID } from 'node:crypto'
import { validIncident } from './incident-domain.mjs'

const recipient = 'matthew@rocmtssolutions.com'
const hash = (value) => createHash('sha256').update(value).digest('hex')

// Available before login. No caller-controlled addresses, subjects, files or free-form content.
export async function desktopIncident(request, { db, send, fail, timestamp, now = Date.now }) {
  const d = request.data,
    ip = request.rawRequest?.ip
  if (!validIncident(d) || !ip || typeof ip !== 'string' || ip.length > 200)
    fail('invalid-argument', 'Invalid desktop incident.')
  const ref = db.doc('desktopIncidents/' + d.id),
    attempt = randomUUID()
  const fingerprint = hash(JSON.stringify(d, Object.keys(d).sort()))
  const limits = [
    [db.doc('desktopIncidentLimits/ip-' + hash(ip)), 30],
    [db.doc('desktopIncidentLimits/global'), 300],
  ]
  const status = await db.runTransaction(async (tx) => {
    const previous = (await tx.get(ref)).data()
    if (previous) {
      if (previous.fingerprint !== fingerprint) fail('already-exists', 'Incident ID in use.')
      if (previous.state === 'sent') return 'sent'
      if (previous.nextAt > now()) return 'pending'
    }
    const saved = await Promise.all(limits.map(([key]) => tx.get(key)))
    const counts = saved.map((s) =>
      s.data()?.start > now() - 3600000 ? s.data() : { count: 0, start: now() },
    )
    if (counts.some((v, i) => v.count >= limits[i][1])) return 'pending'
    limits.forEach(([key], i) =>
      tx.set(key, { start: counts[i].start, count: counts[i].count + 1 }),
    )
    // A lease prevents concurrent SMTP attempts. Retry abandoned attempts with the same Message-ID.
    tx.set(ref, {
      fingerprint,
      attempt,
      state: 'sending',
      nextAt: now() + 300000,
      updatedAt: timestamp(),
    })
    return 'send'
  })
  if (status !== 'send') return { status }
  const title =
    d.reason === 'unresponsive'
      ? 'Prolonged freeze'
      : d.reason === 'unexpected-exit'
        ? 'Unexpected exit'
        : d.reason === 'view-failed'
          ? 'View failed'
          : 'Window crash'
  const text = [
    'CERMS 5 automatic incident report',
    '',
    'Event     ' + title,
    'Window    ' + d.window,
    'Reason    ' + d.reason,
    'Time      ' + new Date(d.at).toISOString() + ' (device clock)',
    'CERMS     ' + d.version,
    'Electron  ' + d.electron,
    'Platform  ' + d.platform + ' / ' + d.arch,
    'Exit code ' + (d.exitCode ?? 'Unavailable'),
    ...(d.seconds ? ['Unresponsive for at least ' + d.seconds + ' seconds.'] : []),
    'Report ID ' + d.id,
    '',
    'This is a client-reported event. It does not confirm any payment or checkout outcome.',
    ...(d.reason === 'unexpected-exit'
      ? ['Detected on restart. A forced stop or power loss can also cause this event.']
      : []),
  ].join('\n')
  const result = await send({
    from: { name: 'CERMS 5 Desktop', address: 'system@rocmtssolutions.com' },
    to: [recipient],
    subject: '[CERMS 5] ' + title + ' · ' + d.window + ' · ' + d.version,
    messageId: '<cerms5-incident-' + d.id + '@rocmtssolutions.com>',
    text,
    disableFileAccess: true,
    disableUrlAccess: true,
  })
  if (
    !result.accepted?.some(
      (v) => (typeof v === 'string' ? v : v.address)?.toLowerCase() === recipient,
    )
  )
    return { status: 'pending' }
  await db.runTransaction(async (tx) => {
    if ((await tx.get(ref)).data()?.attempt !== attempt) fail('aborted', 'Delivery changed.')
    tx.update(ref, { state: 'sent', updatedAt: timestamp() })
  })
  return { status: 'sent' }
}

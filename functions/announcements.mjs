import {
  announcementOwner,
  announcementBusiness,
  announcementVisible,
  applicableAnnouncementLinks,
  readAnnouncement,
  validAnnouncementRequest,
  validateAnnouncementData,
} from './announcement-domain.mjs'

export const announcementPath = (scope, business) =>
  scope === 'global' ? 'desktopAnnouncements/global/messages' : `system/${business}/announcements`
const validStored = (snapshot, scope, business) => {
  if (!snapshot?.exists) return null
  const data = snapshot.data()
  if (!data) return null
  const { createdBy: _creator, updatedBy: _actor, ...publicData } = data
  return readAnnouncement({
    ...publicData,
    id: snapshot.id,
    scope,
    business: scope === 'global' ? null : business,
  })
}
export async function desktopAnnouncements(request, { db, fail, now = Date.now }) {
  const d = request.data
  if (!validAnnouncementRequest(d)) fail('invalid-argument', 'Check the announcement request.')
  const uid = request.auth?.uid
  let business = null
  if (uid) {
    const profile = await db.doc(`users/${uid}`).get()
    if (profile.exists && announcementBusiness(profile.data()?.access))
      business = profile.data().access
  }
  if (d.action === 'list') {
    const read = async (scope, after) => {
      if (after === null || (scope === 'business' && !business)) return { rows: [], next: null }
      let q = db
        .collection(announcementPath(scope, business))
        .where('enabled', '==', true)
        .orderBy('__name__')
        .limit(50)
      if (after) q = q.startAfter(after)
      const page = await q.get(),
        rows = page.docs
          .map((s) => validStored(s, scope, business))
          .filter(Boolean)
          .filter((s) => announcementVisible(s, d.version, d.platform, now()))
      return { rows, next: page.size === 50 ? page.docs.at(-1).id : null }
    }
    const [global, privatePage] = await Promise.all([
      read('global', d.cursor?.global),
      read('business', d.cursor?.business),
    ])
    return {
      rows: [...global.rows, ...privatePage.rows],
      business,
      cursor:
        global.next || privatePage.next
          ? { global: global.next, business: privatePage.next }
          : null,
    }
  }
  if (d.action === 'resolve') {
    if (d.scope === 'business' && !business)
      fail('permission-denied', 'Sign in to open this business announcement.')
    const snapshot = await db.doc(`${announcementPath(d.scope, business)}/${d.id}`).get()
    const saved = validStored(snapshot, d.scope, business)
    if (!saved || !announcementVisible(saved, d.version, d.platform, now()))
      fail(
        'failed-precondition',
        'This announcement is no longer available. Refresh announcements.',
      )
    const link = applicableAnnouncementLinks(saved, d.platform).find((link) => link.id === d.linkId)
    if (!link) fail('not-found', 'This announcement link is not available on this platform.')
    return { url: link.url }
  }
  if (uid !== announcementOwner || !business)
    fail('permission-denied', 'Only the owner can manage announcements.')
  if (d.scope === 'business' && business !== d.business)
    fail('permission-denied', 'Switch to this business before managing its announcements.')
  if (d.scope === 'business') {
    const system = await db.doc(`system/${business}`).get()
    if (!system.exists) fail('failed-precondition', 'This business is unavailable.')
  }
  const path = announcementPath(d.scope, d.business)
  if (d.action === 'adminList') {
    let q = db.collection(path).orderBy('__name__').limit(50)
    if (d.cursor) q = q.startAfter(d.cursor)
    const page = await q.get()
    return {
      rows: page.docs.map((s) => validStored(s, d.scope, d.business)).filter(Boolean),
      more: page.size === 50,
      cursor: page.size === 50 ? page.docs.at(-1).id : null,
    }
  }
  const ref = db.doc(`${path}/${d.id}`)
  return db.runTransaction(async (tx) => {
    const profile = await tx.get(db.doc(`users/${uid}`))
    if (
      !profile.exists ||
      !announcementBusiness(profile.data()?.access) ||
      (d.scope === 'business' && profile.data().access !== d.business)
    )
      fail('permission-denied', 'Business access changed. Reload announcements.')
    if (d.scope === 'business' && !(await tx.get(db.doc(`system/${d.business}`))).exists)
      fail('failed-precondition', 'This business is unavailable.')
    const snapshot = await tx.get(ref),
      current = validStored(snapshot, d.scope, d.business)
    if (snapshot.exists && !current)
      fail('failed-precondition', 'This stored announcement needs review.')
    if (d.action === 'pause' && !current) fail('not-found', 'Announcement not found.')
    const data =
      d.action === 'pause'
        ? validateAnnouncementData({
            ...Object.fromEntries(
              [
                'title',
                'message',
                'kind',
                'enabled',
                'dismissible',
                'beforeVersion',
                'platforms',
                'startsAt',
                'endsAt',
                'links',
              ].map((key) => [key, current[key]]),
            ),
            enabled: false,
          })
        : validateAnnouncementData(d.announcement)
    const oldData = current
      ? validateAnnouncementData(
          Object.fromEntries(Object.keys(data).map((key) => [key, current[key]])),
        )
      : null
    if ((current?.revision ?? 0) !== d.expectedRevision) {
      if (
        current?.revision === d.expectedRevision + 1 &&
        JSON.stringify(data) === JSON.stringify(oldData)
      )
        return current
      fail('failed-precondition', 'Announcement changed. Reload it before saving.')
    }
    if (current && JSON.stringify(data) === JSON.stringify(oldData)) return current
    const next = {
      ...data,
      revision: (current?.revision ?? 0) + 1,
      createdAt: current?.createdAt ?? now(),
      updatedAt: now(),
      createdBy: snapshot.exists ? (snapshot.data().createdBy ?? null) : uid,
      updatedBy: uid,
    }
    tx.set(ref, next)
    return readAnnouncement({
      ...data,
      id: d.id,
      scope: d.scope,
      business: d.scope === 'global' ? null : d.business,
      revision: next.revision,
      createdAt: next.createdAt,
      updatedAt: next.updatedAt,
    })
  })
}

import assert from 'node:assert/strict'
import { desktopAnnouncements } from '../../functions/announcements.mjs'
import { announcementOwner } from '../../functions/announcement-domain.mjs'
export const id = (n) => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`
export const data = (extra = {}) => ({
  title: 'Update available',
  message: 'Use the download link.',
  kind: 'update',
  enabled: true,
  dismissible: false,
  beforeVersion: '5.0.0-alpha.12',
  platforms: ['win32', 'darwin'],
  startsAt: null,
  endsAt: null,
  links: [
    {
      id: id(101),
      label: 'Download Windows',
      url: 'https://example.test/windows.exe',
      platform: 'win32',
    },
    { id: id(102), label: 'Download Mac', url: 'https://example.test/mac.dmg', platform: 'darwin' },
  ],
  ...extra,
})
export const stored = (extra = {}) => ({
  ...data(extra),
  revision: 1,
  createdAt: 100,
  updatedAt: 100,
  createdBy: announcementOwner,
  updatedBy: announcementOwner,
})
export function fixture() {
  const docs = new Map([
    [`users/${announcementOwner}`, { access: 'club-a', version: '99.0.0' }],
    ['users/staff', { access: 'club-a' }],
    ['users/other', { access: 'club-b' }],
    ['system/club-a', {}],
    ['system/club-b', {}],
  ])
  const reads = [],
    writes = []
  const snapshot = (path) => ({
    id: path.split('/').at(-1),
    exists: docs.has(path),
    data: () => structuredClone(docs.get(path)),
  })
  const db = {
    doc: (path) => ({
      path,
      get: async () => {
        reads.push(path)
        return snapshot(path)
      },
    }),
    collection: (path) => {
      const build = (state = {}) => ({
        where: (field, op, value) => build({ ...state, field, op, value }),
        orderBy: () => build(state),
        limit: (size) => build({ ...state, size }),
        startAfter: (cursor) => build({ ...state, cursor }),
        get: async () => {
          reads.push(path)
          assert.ok(state.size <= 50)
          const rows = [...docs.keys()]
            .filter(
              (p) =>
                p.startsWith(path + '/') &&
                !p.slice(path.length + 1).includes('/') &&
                (!state.field || docs.get(p)[state.field] === state.value) &&
                (!state.cursor || p.split('/').at(-1) > state.cursor),
            )
            .sort()
            .slice(0, state.size)
            .map(snapshot)
          return { docs: rows, size: rows.length }
        },
      })
      return build()
    },
    runTransaction: async (fn) => {
      const pending = []
      const result = await fn({
        get: async (ref) => {
          reads.push(ref.path)
          return snapshot(ref.path)
        },
        set: (ref, value) => pending.push([ref.path, structuredClone(value)]),
      })
      for (const [path, value] of pending) {
        docs.set(path, value)
        writes.push(path)
      }
      return result
    },
  }
  const fail = (code, message) => {
    throw Object.assign(Error(message), { code })
  }
  const call = (d, uid) =>
    desktopAnnouncements(
      { data: d, ...(uid ? { auth: { uid } } : {}) },
      { db, fail, now: () => 1000 },
    )
  return { docs, reads, writes, call }
}

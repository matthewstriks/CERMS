import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useMembershipSession } from './membership-session'
import {
  announcementVisible,
  type Announcement,
  type AnnouncementCursor,
} from '../../../shared/announcements'
import type { AppInfo } from '../../../shared/desktop'
import { diagnosticFailure } from '../../../shared/diagnostics'

interface AnnouncementFeed {
  rows: Announcement[]
  info: AppInfo | null
  isDismissed(row: Announcement): boolean
  dismiss(row: Announcement): void
  open(row: Announcement, linkId: string): Promise<void>
  refresh(): void
}
const Context = createContext<AnnouncementFeed | null>(null)
const dismissalStore = 'cerms5-announcement-dismissals-v1'
function readDismissals(): Record<string, number> {
  try {
    const saved = JSON.parse(localStorage.getItem(dismissalStore) ?? '[]')
    if (!Array.isArray(saved)) return {}
    return Object.fromEntries(
      saved
        .filter(
          (x: unknown) =>
            Array.isArray(x) &&
            typeof x[0] === 'string' &&
            x[0].length <= 4000 &&
            Number.isSafeInteger(x[1]) &&
            x[1] > 0,
        )
        .slice(-200),
    )
  } catch {
    return {}
  }
}
export function useAnnouncements() {
  const value = useContext(Context)
  if (!value) throw Error('Announcements provider is missing')
  return value
}
export function AnnouncementsProvider({ children }: { children: ReactNode }) {
  const { reader, switching } = useMembershipSession()
  const [info, setInfo] = useState<AppInfo | null>(null),
    [revision, setRevision] = useState(0)
  const [saved, setSaved] = useState<{ key: string; rows: Announcement[] }>({ key: '', rows: [] })
  const [dismissed, setDismissed] = useState(readDismissals),
    [tick, setTick] = useState(Date.now())
  const current = useRef(reader)
  current.current = reader
  const key = JSON.stringify([reader?.uid, reader?.club, switching, info?.version, info?.platform])
  useEffect(() => {
    let active = true
    void window.desktop
      .getAppInfo()
      .then((value) => {
        if (active) setInfo(value)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])
  const auth = useCallback(async () => {
    const expected = current.current
    if (!expected) return undefined
    const { getFirebaseServices } = await import('../../../data/firebase-membership')
    const user = getFirebaseServices().auth.currentUser
    if (!user || user.uid !== expected.uid) throw Error('Sign in again to load announcements.')
    const token = await user.getIdToken()
    if (current.current?.uid !== expected.uid || current.current?.club !== expected.club)
      throw Error('Your business changed.')
    return token
  }, [])
  useEffect(() => {
    if (!info || switching) return
    let active = true,
      pending = false,
      again = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const refresh = async () => {
      if (!active) return
      if (pending) {
        again = true
        return
      }
      pending = true
      try {
        const token = await auth(),
          rows: Announcement[] = []
        let cursor: AnnouncementCursor | undefined
        const seen = new Set<string>()
        do {
          if (!active) return
          const page = await window.desktop.getAnnouncements(token, cursor)
          if (!active) return
          if (reader && page.business !== reader.club) throw Error('Your business access changed.')
          rows.push(
            ...page.rows.filter(
              (row) => row.scope === 'global' || (!!reader && row.business === reader.club),
            ),
          )
          cursor = page.cursor ?? undefined
          if (cursor) {
            const position = JSON.stringify(cursor)
            if (seen.has(position)) throw Error('Announcements did not advance.')
            seen.add(position)
          }
        } while (cursor)
        const unique = [...new Map(rows.map((row) => [`${row.scope}:${row.id}`, row])).values()]
        const priority = { update: 3, warning: 2, info: 1 }
        unique.sort(
          (a, b) =>
            priority[b.kind] - priority[a.kind] ||
            b.updatedAt - a.updatedAt ||
            a.id.localeCompare(b.id),
        )
        if (active) {
          setSaved({ key, rows: unique })
          setTick(Date.now())
        }
      } catch (error) {
        if (active) {
          setSaved({ key, rows: [] })
          diagnosticFailure('announcements.refresh', error)
        }
      } finally {
        pending = false
        if (active) {
          if (again) {
            again = false
            void refresh()
          } else timer = setTimeout(() => void refresh(), 60000)
        }
      }
    }
    const reload = () => {
      if (timer) clearTimeout(timer)
      void refresh()
    }
    void refresh()
    window.addEventListener('focus', reload)
    window.addEventListener('online', reload)
    window.addEventListener('cerms:announcements-changed', reload)
    const clock = setInterval(() => setTick(Date.now()), 15000)
    return () => {
      active = false
      if (timer) clearTimeout(timer)
      clearInterval(clock)
      window.removeEventListener('focus', reload)
      window.removeEventListener('online', reload)
      window.removeEventListener('cerms:announcements-changed', reload)
    }
  }, [key, revision, info, reader?.uid, reader?.club, switching, auth])
  const dismissalKey = (row: Announcement) =>
    JSON.stringify(
      row.scope === 'global' ? ['global', row.id] : ['business', reader?.uid, reader?.club, row.id],
    )
  const rows = useMemo(
    () =>
      saved.key === key && !switching && info
        ? saved.rows.filter((row) => announcementVisible(row, info.version, info.platform, tick))
        : [],
    [saved, key, switching, info, tick],
  )
  return (
    <Context.Provider
      value={{
        rows,
        info,
        isDismissed: (row) => dismissed[dismissalKey(row)] === row.revision,
        dismiss(row) {
          if (!row.dismissible) return
          const id = dismissalKey(row)
          setDismissed((previous) => {
            const next = { ...previous, [id]: row.revision }
            try {
              localStorage.setItem(dismissalStore, JSON.stringify(Object.entries(next).slice(-200)))
            } catch {
              /* Session dismissal still works. */
            }
            return next
          })
        },
        async open(row, linkId) {
          const token = await auth()
          if (row.scope === 'business' && row.business !== current.current?.club)
            throw Error('Your business changed. Refresh announcements.')
          await window.desktop.openAnnouncementLink({
            id: row.id,
            scope: row.scope,
            linkId,
            ...(token ? { token } : {}),
          })
        },
        refresh() {
          setRevision((value) => value + 1)
        },
      }}
    >
      {children}
    </Context.Provider>
  )
}

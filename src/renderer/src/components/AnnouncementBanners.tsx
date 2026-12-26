import { useEffect, useRef, useState } from 'react'
import { ExternalLink, Megaphone, X } from 'lucide-react'
import { applicableAnnouncementLinks, type Announcement } from '../../../shared/announcements'
import { useAnnouncements } from '../lib/announcements'
import ListPagination, { useListPage } from './ListPagination'
import './Announcements.css'

function AnnouncementCard({ row, compact = false }: { row: Announcement; compact?: boolean }) {
  const feed = useAnnouncements()
  const [error, setError] = useState(''),
    [opening, setOpening] = useState(false)
  return (
    <article
      className={`announcement-card ${row.kind}${compact ? ' compact' : ''}`}
      aria-label={row.title}
    >
      <div className="announcement-content">
        <strong>{row.title}</strong>
        <p>{row.message}</p>
        <div className="announcement-links">
          {applicableAnnouncementLinks(row, feed.info?.platform ?? '').map((link) => (
            <button
              type="button"
              key={link.id}
              disabled={opening}
              onClick={async () => {
                setError('')
                setOpening(true)
                try {
                  await feed.open(row, link.id)
                } catch {
                  setError('This link could not be opened. Refresh announcements and try again.')
                } finally {
                  setOpening(false)
                }
              }}
            >
              {link.label}
              <ExternalLink size={13} aria-hidden="true" />
            </button>
          ))}
        </div>
        {error && <p role="alert">{error}</p>}
      </div>
      {row.dismissible && !feed.isDismissed(row) && (
        <button
          className="announcement-dismiss"
          type="button"
          aria-label={`Dismiss ${row.title}`}
          onClick={() => feed.dismiss(row)}
        >
          <X size={15} />
        </button>
      )}
    </article>
  )
}
function AnnouncementViewer({ close }: { close(): void }) {
  const feed = useAnnouncements(),
    dialog = useRef<HTMLDialogElement>(null)
  const page = useListPage(feed.rows, JSON.stringify([feed.info?.version, feed.info?.platform]))
  useEffect(() => {
    dialog.current?.showModal()
    return () => dialog.current?.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      className="announcement-dialog"
      aria-labelledby="announcements-title"
      onCancel={close}
    >
      <div className="dialog-heading">
        <h2 id="announcements-title">Announcements</h2>
        <button onClick={close}>Close</button>
      </div>
      <button onClick={feed.refresh}>Refresh announcements</button>
      {!feed.rows.length && <p>No current announcements for this app version and business.</p>}
      {page.rows.map((row) => (
        <AnnouncementCard key={`${row.scope}:${row.id}:${row.revision}`} row={row} />
      ))}
      <ListPagination page={page} label="announcements" />
    </dialog>
  )
}
export default function AnnouncementBanners({ compact = false }: { compact?: boolean }) {
  const feed = useAnnouncements(),
    [viewer, setViewer] = useState(false)
  const visible = feed.rows.filter((row) => !feed.isDismissed(row))
  if (!feed.rows.length && !viewer) return null
  return (
    <section
      className={`announcement-banners${compact ? ' login-announcements' : ''}`}
      aria-label="CERMS announcements"
    >
      {visible.slice(0, compact ? 1 : 3).map((row) => (
        <AnnouncementCard key={`${row.scope}:${row.id}:${row.revision}`} row={row} compact />
      ))}
      <button type="button" className="announcement-view-all" onClick={() => setViewer(true)}>
        <Megaphone size={14} />
        View announcements ({feed.rows.length})
      </button>
      {viewer && <AnnouncementViewer close={() => setViewer(false)} />}
    </section>
  )
}

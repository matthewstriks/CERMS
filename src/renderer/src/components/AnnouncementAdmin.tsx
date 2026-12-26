import { useEffect, useMemo, useRef, useState } from 'react'
import { createAnnouncementAdmin } from '../../../data/firebase-announcements'
import {
  announcementOwner,
  announcementPlatforms,
  announcementVisible,
  applicableAnnouncementLinks,
  validateAnnouncementData,
  type Announcement,
  type AnnouncementData,
  type AnnouncementScope,
  type AnnouncementPlatform,
} from '../../../shared/announcements'
import { useMembershipSession } from '../lib/membership-session'
import { useAnnouncements } from '../lib/announcements'
import ListPagination, { useListPage } from './ListPagination'
import './Announcements.css'

const platformName: Record<string, string> = {
  win32: 'Windows',
  darwin: 'Mac',
  linux: 'Linux',
  all: 'Every selected platform',
}
const blank = (): AnnouncementData => ({
  title: '',
  message: '',
  kind: 'info',
  enabled: false,
  dismissible: true,
  beforeVersion: null,
  platforms: ['win32', 'darwin'],
  startsAt: null,
  endsAt: null,
  links: [],
})
const fields = (row: Announcement): AnnouncementData => ({
  title: row.title,
  message: row.message,
  kind: row.kind,
  enabled: row.enabled,
  dismissible: row.dismissible,
  beforeVersion: row.beforeVersion,
  platforms: row.platforms,
  startsAt: row.startsAt,
  endsAt: row.endsAt,
  links: row.links,
})
const localTime = (value: number | null) =>
  value === null
    ? ''
    : new Date(value - new Date(value).getTimezoneOffset() * 60000).toISOString().slice(0, 16)
function AnnouncementEditor({
  scope,
  row,
  save,
  close,
}: {
  scope: AnnouncementScope
  row: Announcement | null
  save(id: string, revision: number, data: AnnouncementData): Promise<void>
  close(): void
}) {
  const feed = useAnnouncements(),
    dialog = useRef<HTMLDialogElement>(null),
    pending = useRef(false)
  const [draft, setDraft] = useState(() => (row ? fields(row) : blank())),
    [id] = useState(() => row?.id ?? crypto.randomUUID())
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  const [previewVersion, setPreviewVersion] = useState(feed.info?.version ?? ''),
    [previewPlatform, setPreviewPlatform] = useState<AnnouncementPlatform>(
      (feed.info?.platform as AnnouncementPlatform) ?? 'win32',
    )
  useEffect(() => {
    dialog.current?.showModal()
    return () => dialog.current?.close()
  }, [])
  const set = <K extends keyof AnnouncementData>(key: K, value: AnnouncementData[K]) =>
    setDraft((previous) => ({ ...previous, [key]: value }))
  async function submit(enabled: boolean) {
    if (pending.current) return
    setError('')
    let data: AnnouncementData
    try {
      data = validateAnnouncementData({ ...draft, enabled })
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Check the announcement.')
      return
    }
    pending.current = true
    setBusy(true)
    try {
      await save(id, row?.revision ?? 0, data)
      close()
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : 'The announcement save was not confirmed. Reload before retrying.',
      )
    } finally {
      pending.current = false
      setBusy(false)
    }
  }
  const preview = { ...draft, enabled: true },
    shows = announcementVisible(preview, previewVersion, previewPlatform)
  return (
    <dialog
      ref={dialog}
      className="announcement-editor"
      aria-labelledby="announcement-edit-title"
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) close()
      }}
    >
      <div className="dialog-heading">
        <h2 id="announcement-edit-title">{row ? 'Edit announcement' : 'Create announcement'}</h2>
        <button disabled={busy} onClick={close}>
          Cancel
        </button>
      </div>
      <p>
        {scope === 'global'
          ? 'Public notice: visible on the login screen and across all CERMS 5 businesses.'
          : 'Business notice: visible only to signed-in staff in your selected business.'}
      </p>
      <form
        className="announcement-form"
        onSubmit={(event) => {
          event.preventDefault()
          void submit(draft.enabled)
        }}
      >
        <fieldset disabled={busy}>
          <div className="announcement-fields">
            <label>
              Announcement type
              <select
                aria-label="Announcement type"
                value={draft.kind}
                onChange={(event) => {
                  const kind = event.target.value as AnnouncementData['kind']
                  setDraft((old) => ({
                    ...old,
                    kind,
                    ...(kind === 'update'
                      ? {
                          title: old.title || 'Update available',
                          message:
                            old.message ||
                            'Automatic updating is unavailable for this version. Use the download link to install the newest release.',
                          beforeVersion: old.beforeVersion ?? '',
                          dismissible: false,
                        }
                      : {}),
                  }))
                }}
              >
                <option value="info">Information</option>
                <option value="warning">Important notice</option>
                <option value="update">Manual update / download</option>
              </select>
            </label>
            <label>
              Title
              <input
                aria-label="Announcement title"
                maxLength={120}
                required
                value={draft.title}
                onChange={(event) => set('title', event.target.value)}
              />
            </label>
          </div>
          <label>
            Message
            <textarea
              aria-label="Announcement message"
              maxLength={1200}
              required
              value={draft.message}
              onChange={(event) => set('message', event.target.value)}
            />
          </label>
          <fieldset>
            <legend>Show on</legend>
            <div className="button-row">
              {announcementPlatforms.map((platform) => (
                <label className="announcement-check" key={platform}>
                  <input
                    type="checkbox"
                    checked={draft.platforms.includes(platform)}
                    onChange={(event) =>
                      set(
                        'platforms',
                        event.target.checked
                          ? [...draft.platforms, platform]
                          : draft.platforms.filter((p) => p !== platform),
                      )
                    }
                  />
                  {platformName[platform]}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="announcement-check">
            <input
              type="checkbox"
              checked={draft.beforeVersion !== null}
              disabled={draft.kind === 'update'}
              onChange={(event) => set('beforeVersion', event.target.checked ? '' : null)}
            />
            Only show to apps older than a version
          </label>
          {draft.beforeVersion !== null && (
            <label>
              Target version
              <input
                aria-label="Announcement target version"
                required
                placeholder="5.0.0-alpha.13"
                value={draft.beforeVersion}
                onChange={(event) => set('beforeVersion', event.target.value.trim())}
              />
              <small>
                Apps on this version or newer will not see the notice. Each installation is checked
                separately.
              </small>
            </label>
          )}
          <div className="announcement-fields">
            <label>
              Start showing (optional)
              <input
                aria-label="Announcement start time"
                type="datetime-local"
                value={localTime(draft.startsAt)}
                onChange={(event) =>
                  set('startsAt', event.target.value ? +new Date(event.target.value) : null)
                }
              />
            </label>
            <label>
              Stop showing (optional)
              <input
                aria-label="Announcement end time"
                type="datetime-local"
                value={localTime(draft.endsAt)}
                onChange={(event) =>
                  set('endsAt', event.target.value ? +new Date(event.target.value) : null)
                }
              />
            </label>
          </div>
          <label className="announcement-check">
            <input
              type="checkbox"
              checked={draft.dismissible}
              onChange={(event) => set('dismissible', event.target.checked)}
            />
            Allow people to dismiss this notice
          </label>
          <h3>Links</h3>
          <p>
            Links open an HTTPS website in the browser. Choose Mac or Windows for platform-specific
            downloads, or one website for every selected platform.
          </p>
          {draft.links.map((link, index) => (
            <div className="announcement-link-edit" key={link.id}>
              <label>
                Button label
                <input
                  aria-label={`Announcement link ${index + 1} label`}
                  maxLength={80}
                  required
                  value={link.label}
                  onChange={(event) =>
                    set(
                      'links',
                      draft.links.map((l) =>
                        l.id === link.id ? { ...l, label: event.target.value } : l,
                      ),
                    )
                  }
                />
              </label>
              <label>
                HTTPS address
                <input
                  aria-label={`Announcement link ${index + 1} URL`}
                  type="url"
                  maxLength={2048}
                  required
                  value={link.url}
                  onChange={(event) =>
                    set(
                      'links',
                      draft.links.map((l) =>
                        l.id === link.id ? { ...l, url: event.target.value.trim() } : l,
                      ),
                    )
                  }
                />
              </label>
              <label>
                Show link on
                <select
                  aria-label={`Announcement link ${index + 1} platform`}
                  value={link.platform}
                  onChange={(event) =>
                    set(
                      'links',
                      draft.links.map((l) =>
                        l.id === link.id
                          ? { ...l, platform: event.target.value as typeof link.platform }
                          : l,
                      ),
                    )
                  }
                >
                  {['all', ...announcementPlatforms].map((p) => (
                    <option key={p} value={p}>
                      {platformName[p]}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={() =>
                  set(
                    'links',
                    draft.links.filter((l) => l.id !== link.id),
                  )
                }
              >
                Remove link
              </button>
            </div>
          ))}
          <button
            type="button"
            disabled={draft.links.length >= 3}
            onClick={() =>
              set('links', [
                ...draft.links,
                { id: crypto.randomUUID(), label: '', url: '', platform: 'all' },
              ])
            }
          >
            Add link
          </button>
        </fieldset>
        <section className="announcement-preview" aria-label="Announcement preview">
          <h3>Preview</h3>
          <div className="announcement-fields">
            <label>
              Installed version
              <input
                aria-label="Preview installed version"
                value={previewVersion}
                onChange={(event) => setPreviewVersion(event.target.value)}
              />
            </label>
            <label>
              Platform
              <select
                aria-label="Preview platform"
                value={previewPlatform}
                onChange={(event) => setPreviewPlatform(event.target.value as AnnouncementPlatform)}
              >
                {announcementPlatforms.map((p) => (
                  <option key={p} value={p}>
                    {platformName[p]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p>
            {shows
              ? 'Visible for this version and platform once published.'
              : 'Hidden for this version, platform or schedule.'}
          </p>
          <strong>{draft.title || 'Announcement title'}</strong>
          <p>{draft.message || 'Your announcement message.'}</p>
          {applicableAnnouncementLinks(draft, previewPlatform).map((link) => (
            <p key={link.id}>
              {link.label || 'Link label'} · {link.url || 'HTTPS address'}
            </p>
          ))}
        </section>
        {error && (
          <p className="inline-error" role="alert">
            {error}
          </p>
        )}
        <div className="dialog-actions">
          <button disabled={busy} type="button" onClick={() => void submit(false)}>
            Save draft
          </button>
          <button
            className="primary"
            disabled={busy}
            type="button"
            onClick={() => void submit(true)}
          >
            {row?.enabled ? 'Save & publish changes' : 'Publish announcement'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
export default function AnnouncementAdmin() {
  const { reader } = useMembershipSession(),
    feed = useAnnouncements()
  const client = useMemo(
    () => (reader?.uid === announcementOwner ? createAnnouncementAdmin(reader) : null),
    [reader],
  )
  const [scope, setScope] = useState<AnnouncementScope>('global'),
    [rows, setRows] = useState<Announcement[]>([]),
    [cursor, setCursor] = useState<string | null>(null),
    [more, setMore] = useState(false)
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [editing, setEditing] = useState<{ row: Announcement | null } | null>(null)
  const [revision, setRevision] = useState(0)
  const page = useListPage(rows, `${scope}:${reader?.club}:${revision}`)
  const alive = useRef(true),
    loading = useRef(false),
    operation = useRef(0)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  async function load(reset = true) {
    if (!client || (!reset && loading.current)) return
    const run = ++operation.current
    loading.current = true
    setBusy(true)
    setError('')
    try {
      const result = await client.list(scope, reset ? undefined : (cursor ?? undefined))
      if (alive.current && run === operation.current) {
        setRows((previous) =>
          reset
            ? result.rows
            : [
                ...previous,
                ...result.rows.filter((row) => !previous.some((old) => old.id === row.id)),
              ],
        )
        setCursor(result.cursor)
        setMore(result.more)
      }
    } catch (failure) {
      if (alive.current && run === operation.current)
        setError(failure instanceof Error ? failure.message : 'Announcements could not load.')
    } finally {
      if (run === operation.current) {
        loading.current = false
        if (alive.current) setBusy(false)
      }
    }
  }
  useEffect(() => {
    page.reset()
    setRows([])
    setCursor(null)
    setMore(false)
    void load()
    return () => {
      operation.current++
    }
  }, [client, scope, revision])
  if (!client || !reader)
    return (
      <section className="panel settings-card full-width">
        <h2>Announcements</h2>
        <p>
          Messages are shown above the workspace when they apply to your app version and business.
        </p>
        <button onClick={feed.refresh}>Refresh announcements</button>
      </section>
    )
  return (
    <section
      className="panel settings-card full-width announcement-admin"
      aria-labelledby="announcement-admin-title"
    >
      <h2 id="announcement-admin-title">Announcements</h2>
      <p>
        Create public notices for all CERMS 5 installations, or messages for staff in {reader.club}.
        Manual-update notices are shown only below their target version.
      </p>
      <div className="toolbar">
        <label>
          Audience
          <select
            aria-label="Announcement audience"
            disabled={busy || !!editing}
            value={scope}
            onChange={(event) => setScope(event.target.value as AnnouncementScope)}
          >
            <option value="global">All installations · public, including login</option>
            <option value="business">Current business staff · {reader.club}</option>
          </select>
        </label>
        <button className="primary" disabled={busy} onClick={() => setEditing({ row: null })}>
          Create announcement
        </button>
        <button disabled={busy} onClick={() => setRevision((v) => v + 1)}>
          Reload announcement list
        </button>
      </div>
      {notice && <p role="status">{notice}</p>}
      {error && (
        <p className="inline-error" role="alert">
          {error}{' '}
          <button disabled={busy} onClick={() => setRevision((v) => v + 1)}>
            Retry loading announcements
          </button>
        </p>
      )}
      {busy && <p role="status">Loading announcements…</p>}
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Announcement</th>
              <th>Status / target</th>
              <th>Platform</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {page.rows.map((row) => (
              <tr key={row.id}>
                <td>
                  <strong>{row.title}</strong>
                  <small className="catalog-secondary">{row.kind}</small>
                </td>
                <td>
                  {row.enabled ? 'Published' : 'Draft / paused'}
                  {row.beforeVersion && (
                    <small className="catalog-secondary">Older than {row.beforeVersion}</small>
                  )}
                </td>
                <td>{row.platforms.map((p) => platformName[p]).join(', ')}</td>
                <td>
                  <div className="button-row">
                    <button disabled={busy} onClick={() => setEditing({ row })}>
                      Edit announcement
                    </button>
                    {row.enabled && (
                      <button
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true)
                          setError('')
                          try {
                            await client.pause(scope, row.id, row.revision)
                            setNotice('Announcement paused. Clients refresh within a minute.')
                            window.dispatchEvent(new Event('cerms:announcements-changed'))
                            setRevision((v) => v + 1)
                          } catch (failure) {
                            setError(
                              failure instanceof Error
                                ? failure.message
                                : 'Pause was not confirmed. Reload the list.',
                            )
                          } finally {
                            setBusy(false)
                          }
                        }}
                      >
                        Pause announcement
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!busy && !rows.length && !error && <p>No announcements in this audience yet.</p>}
      <ListPagination
        page={page}
        label="announcement management"
        more={more}
        loadMore={() => load(false)}
        disabled={busy}
      />
      {editing && (
        <AnnouncementEditor
          scope={scope}
          row={editing.row}
          close={() => setEditing(null)}
          save={async (id, version, data) => {
            await client.save(scope, id, version, data)
            if (alive.current) {
              setNotice(
                data.enabled
                  ? 'Announcement published. Eligible clients refresh within a minute.'
                  : 'Announcement saved as a draft.',
              )
              setRevision((v) => v + 1)
              window.dispatchEvent(new Event('cerms:announcements-changed'))
            }
          }}
        />
      )}
    </section>
  )
}

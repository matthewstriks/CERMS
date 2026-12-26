import { useEffect, useMemo, useRef, useState } from 'react'
import type { MembershipReader } from '../../../../data/membership-contracts'
import {
  createActivityHistory,
  type ActivityHistoryProgress,
} from '../../../../data/firebase-activity-history'
import {
  emptyActivityQuery,
  type ActivityHistoryQuery,
  type ActivityHistoryRow,
} from '../../../../domain/activity-history'
import ListPagination, { useListPage } from '../../components/ListPagination'
import { Badge } from '../../components/ui'

const date = (value: number | null) =>
  value === null ? 'Not recorded' : new Date(value).toLocaleString()
export default function ActivityHistory({ reader }: { reader: MembershipReader }) {
  const client = useMemo(() => createActivityHistory(reader), [reader])
  const [draft, setDraft] = useState(emptyActivityQuery),
    [applied, setApplied] = useState(emptyActivityQuery)
  const [rows, setRows] = useState<ActivityHistoryRow[]>([]),
    [cursor, setCursor] = useState<string | null>(null)
  const [unresolvedNames, setUnresolvedNames] = useState(0)
  const [busy, setBusy] = useState(false),
    [loaded, setLoaded] = useState(false),
    [error, setError] = useState(''),
    [canceled, setCanceled] = useState(false)
  const [progress, setProgress] = useState<ActivityHistoryProgress>({ scanned: 0, matches: 0 }),
    [revision, setRevision] = useState(0)
  const operation = useRef(0),
    request = useRef<AbortController | null>(null)
  const pagination = useListPage(rows, JSON.stringify([reader.uid, reader.club, applied, revision]))
  async function load(reset: boolean) {
    const run = ++operation.current
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    setError('')
    setCanceled(false)
    if (reset) {
      client.clear()
      pagination.reset()
      setRows([])
      setCursor(null)
      setUnresolvedNames(0)
      setLoaded(false)
      setProgress({ scanned: 0, matches: 0 })
    }
    try {
      const page = await client.page(
        applied,
        reset ? undefined : (cursor ?? undefined),
        controller.signal,
        (state) => {
          if (run === operation.current) setProgress(state)
        },
      )
      if (run !== operation.current) return
      setRows((previous) =>
        reset
          ? page.rows
          : [...previous, ...page.rows.filter((row) => !previous.some((old) => old.id === row.id))],
      )
      setCursor(page.cursor)
      setUnresolvedNames(page.unresolvedNames)
      setLoaded(true)
      setProgress({ scanned: page.scanned, matches: page.rows.length })
    } catch (failure) {
      if (run !== operation.current) return
      if (controller.signal.aborted) setCanceled(true)
      else
        setError(
          failure instanceof Error
            ? failure.message
            : 'Activity history could not be loaded. Retry the search.',
        )
    } finally {
      if (run === operation.current) setBusy(false)
    }
  }
  useEffect(() => {
    void load(true)
    return () => {
      operation.current++
      request.current?.abort()
      client.clear()
    }
  }, [client, applied, revision])
  const field = <K extends keyof ActivityHistoryQuery>(key: K, value: ActivityHistoryQuery[K]) =>
    setDraft((previous) => ({ ...previous, [key]: value }))
  const unavailable = rows.some((row) => !row.name) || unresolvedNames > 0
  return (
    <section className="panel activity-history">
      <h2>Activity & rental history</h2>
      <p>
        Search saved visits in {reader.club}, including ended rentals. For example, enter Hourly
        rental and assignment 50 to find its previous occupants.
      </p>
      <form
        className="history-search"
        onSubmit={(event) => {
          event.preventDefault()
          setApplied({ ...draft })
          setRevision((value) => value + 1)
        }}
      >
        <label>
          Rental product
          <input
            aria-label="History rental product"
            value={draft.rental}
            maxLength={200}
            disabled={busy}
            placeholder="e.g. Hourly rental"
            onChange={(event) => field('rental', event.target.value)}
          />
        </label>
        <label>
          Assigned room/number
          <input
            aria-label="History assigned room/number"
            value={draft.assignment}
            maxLength={200}
            disabled={busy}
            placeholder="e.g. 50 or L-7"
            onChange={(event) => field('assignment', event.target.value)}
          />
        </label>
        <label>
          Member name, number or ID
          <input
            aria-label="History member search"
            value={draft.member}
            maxLength={200}
            disabled={busy}
            onChange={(event) => field('member', event.target.value)}
          />
        </label>
        <label>
          Visit status
          <select
            aria-label="History visit status"
            value={draft.status}
            disabled={busy}
            onChange={(event) =>
              field('status', event.target.value as ActivityHistoryQuery['status'])
            }
          >
            <option value="all">All visits</option>
            <option value="ended">Ended visits</option>
            <option value="active">Active / ending visits</option>
          </select>
        </label>
        <label>
          From
          <input
            aria-label="History from date"
            type="date"
            value={draft.from}
            disabled={busy}
            onChange={(event) => field('from', event.target.value)}
          />
        </label>
        <label>
          To
          <input
            aria-label="History to date"
            type="date"
            value={draft.to}
            disabled={busy}
            onChange={(event) => field('to', event.target.value)}
          />
        </label>
        <div className="button-row">
          <button className="primary" disabled={busy}>
            Search activity
          </button>
          <button
            type="button"
            onClick={() => {
              request.current?.abort()
              setDraft(emptyActivityQuery())
              setApplied(emptyActivityQuery())
              setRevision((value) => value + 1)
            }}
          >
            Reset activity search
          </button>
          <button type="button" disabled={busy} onClick={() => setRevision((value) => value + 1)}>
            Refresh activity history
          </button>
        </div>
      </form>
      <p className="page-note">
        Rental product names or IDs and assignments match exactly (50 does not match 150). Dates
        filter the visit start. Records use saved activity-ID order, including older records without
        dates. Member names come from saved visits/receipts or the current member profile.
      </p>
      {busy && (
        <div className="history-progress" role="status">
          <span>
            Searching saved activity… {progress.scanned.toLocaleString()} records checked
            {progress.matches ? ` · ${progress.matches} matches in this batch` : ''}.
          </span>
          <button type="button" onClick={() => request.current?.abort()}>
            Cancel activity search
          </button>
        </div>
      )}
      {error && (
        <p className="inline-error" role="alert">
          {error}{' '}
          <button disabled={busy} onClick={() => void load(!rows.length)}>
            Retry activity search
          </button>
        </p>
      )}
      {canceled && (
        <p role="status">
          Activity search canceled.{' '}
          <button onClick={() => void load(!rows.length)}>Retry activity search</button>
        </p>
      )}
      {loaded && (
        <p>
          {rows.length.toLocaleString()} matching activities loaded ·{' '}
          {progress.scanned.toLocaleString()} saved records checked.{' '}
          {cursor
            ? 'More matches are available with Next.'
            : unresolvedNames
              ? 'All saved activity checked; some member names could not be matched.'
              : 'All saved activity has been searched for these filters.'}
        </p>
      )}
      {unavailable && (
        <p className="notice">
          Some member names are unavailable. Search by rental and assignment to include records
          whose names could not be matched; listed records retain their member ID.
        </p>
      )}
      <div className="table-scroll">
        <table>
          <caption className="sr-only">Saved activity and rental history</caption>
          <thead>
            <tr>
              <th>Member</th>
              <th>Rental product</th>
              <th>Assigned room/number</th>
              <th>Time in</th>
              <th>Time out</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {pagination.rows.map((row) => (
              <tr key={row.id}>
                <td>
                  <strong>{row.name ?? 'Unavailable member'}</strong>
                  <small className="history-secondary">
                    {row.number ? `#${row.number}` : row.memberId || 'Member ID not recorded'}
                    {row.source === 'profile'
                      ? ' · Current member details'
                      : row.source === 'receipt'
                        ? ' · Saved receipt'
                        : ''}
                  </small>
                </td>
                <td>
                  {row.rental || 'No rental recorded'}
                  {row.productId && (
                    <small className="history-secondary">Product ID: {row.productId}</small>
                  )}
                </td>
                <td>{row.assignment || 'Not recorded'}</td>
                <td>{date(row.enteredAt)}</td>
                <td>{date(row.endedAt)}</td>
                <td>
                  <Badge
                    tone={
                      row.status === 'Active'
                        ? 'green'
                        : row.status === 'Ending'
                          ? 'amber'
                          : 'neutral'
                    }
                  >
                    {row.status}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {loaded && !rows.length && !busy && !error && !canceled && (
        <p className="empty">
          {unresolvedNames
            ? 'No verified member matches. Some activity has unavailable member names; clear the member filter to include it.'
            : 'No saved activity matches these filters.'}
        </p>
      )}
      <ListPagination
        page={pagination}
        label="activity history"
        more={!!cursor}
        loadMore={() => load(false)}
        disabled={busy}
      />
    </section>
  )
}

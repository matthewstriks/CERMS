import { useRef, useState } from 'react'
import { listPage } from '../../../domain/pagination'

export function useListPage<T>(rows: readonly T[], resetKey: unknown, size?: number) {
  const [position, setPosition] = useState({ key: resetKey, index: 0 })
  if (position.key !== resetKey) setPosition({ key: resetKey, index: 0 })
  const page = listPage(rows, position.key === resetKey ? position.index : 0, size)
  return {
    ...page,
    previous: () => setPosition({ key: resetKey, index: page.index - 1 }),
    next: () => setPosition({ key: resetKey, index: page.index + 1 }),
    reset: () => setPosition({ key: resetKey, index: 0 }),
  }
}
type PageControls = ReturnType<typeof useListPage>
export default function ListPagination({
  page,
  label,
  more = false,
  loadMore,
  disabled = false,
}: {
  page: PageControls
  label: string
  more?: boolean
  loadMore?: () => Promise<unknown>
  disabled?: boolean
}) {
  const pending = useRef(false)
  const [loading, setLoading] = useState(false)
  if (!page.total && !more) return null
  return (
    <div className="table-footer list-pagination" role="group" aria-label={`${label} pagination`}>
      <span>
        Page {page.index + 1} · {page.start}–{page.end} of {page.total}
        {more ? '+' : ''} · {page.pageSize} per page
      </span>
      <div>
        <button
          type="button"
          disabled={disabled || loading || !page.hasPrevious}
          aria-label={`Previous ${label} page`}
          onClick={page.previous}
        >
          Previous
        </button>
        <button
          type="button"
          disabled={disabled || loading || !(page.hasNext || (more && loadMore))}
          aria-label={`Next ${label} page`}
          onClick={async () => {
            if (pending.current) return
            if (page.hasNext) {
              page.next()
              return
            }
            if (!more || !loadMore) return
            pending.current = true
            setLoading(true)
            try {
              await loadMore()
              page.next()
            } catch {
              /* The owning list retains its error and retry UI. */
            } finally {
              pending.current = false
              setLoading(false)
            }
          }}
        >
          {loading ? 'Loading…' : 'Next'}
        </button>
      </div>
    </div>
  )
}

export const listPageSize = 50

/** Keep display pages bounded even after filtering, deletion, or a refreshed result set. */
export function listPage<T>(rows: readonly T[], requested: number, size = listPageSize) {
  const pageSize = Number.isFinite(size)
    ? Math.max(1, Math.min(listPageSize, Math.floor(size)))
    : listPageSize
  const pages = Math.max(1, Math.ceil(rows.length / pageSize))
  const index = Math.max(
    0,
    Math.min(pages - 1, Number.isFinite(requested) ? Math.floor(requested) : 0),
  )
  const offset = index * pageSize
  return {
    rows: rows.slice(offset, offset + pageSize),
    index,
    pages,
    pageSize,
    total: rows.length,
    start: rows.length ? offset + 1 : 0,
    end: Math.min(offset + pageSize, rows.length),
    hasPrevious: index > 0,
    hasNext: index + 1 < pages,
  }
}

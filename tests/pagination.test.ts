import { describe, expect, it } from 'vitest'
import { listPage, listPageSize } from '../src/domain/pagination'

describe('shared 50-result display pages', () => {
  const rows = Array.from({ length: 123 }, (_, id) => ({ id }))
  it('visits every result exactly once across full pages and a partial last page', () => {
    const pages = [0, 1, 2].map((index) => listPage(rows, index))
    expect(listPageSize).toBe(50)
    expect(pages.map((p) => p.rows.length)).toEqual([50, 50, 23])
    expect(pages.flatMap((p) => p.rows)).toEqual(rows)
    expect(pages[0]).toMatchObject({ start: 1, end: 50, hasPrevious: false, hasNext: true })
    expect(pages[2]).toMatchObject({ start: 101, end: 123, hasPrevious: true, hasNext: false })
  })
  it('recovers from filtering/deleting the last page, empty results, and invalid positions', () => {
    expect(listPage(rows.slice(0, 3), 2)).toMatchObject({ index: 0, start: 1, end: 3 })
    expect(listPage([], 20)).toMatchObject({
      index: 0,
      start: 0,
      end: 0,
      hasNext: false,
      hasPrevious: false,
    })
    for (const index of [-1, NaN, Infinity]) expect(listPage(rows, index).index).toBe(0)
    expect(listPage(rows, 100).index).toBe(2)
  })
  it('caps requested sizes and never changes the original results used for totals and exports', () => {
    const before = structuredClone(rows)
    for (const size of [100, 1000, Infinity, NaN])
      expect(listPage(rows, 0, size).rows).toHaveLength(50)
    expect(listPage(rows, 0, 15).rows).toHaveLength(15)
    expect(rows).toEqual(before)
  })
})

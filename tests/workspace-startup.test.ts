import { afterEach, describe, expect, it, vi } from 'vitest'
import { FirstPage, preloadBudgetMs } from '../src/data/workspace-pages'
import type { MembershipReader } from '../src/data/membership-contracts'
import { defaultStaffPermissions } from '../src/domain/staff-permissions'
import { prepareLists } from '../src/renderer/src/lib/workspace-startup'

const catalog = vi.hoisted(() => ({
  categories: vi.fn(async () => []),
  products: vi.fn(async () => []),
}))
vi.mock('../src/data/firebase-catalog', () => ({ createCatalog: () => catalog }))
vi.mock('../src/renderer/src/features/Members', () => ({ default: () => null }))
vi.mock('../src/renderer/src/features/Registers', () => ({ default: () => null }))
vi.mock('../src/renderer/src/features/PointOfSale', () => ({ default: () => null }))
vi.mock('../src/renderer/src/features/Products', () => ({ default: () => null }))

function staff(processSales: boolean): MembershipReader {
  return {
    uid: 'fixture',
    club: 'test',
    staffName: 'Test',
    permissions: { ...defaultStaffPermissions, processSales },
    list: vi.fn(async () => ({ members: [], nextCursor: null })),
    history: vi.fn(),
    close: vi.fn(),
  }
}

afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
})

describe('workspace preparation', () => {
  it('only requests first pages for allowed features', async () => {
    const reader = staff(true)
    await prepareLists(reader, 'overview')
    expect(reader.list).toHaveBeenCalledExactlyOnceWith(
      { search: '', field: 'name', dnaOnly: false },
      true,
    )
    expect(reader.history).not.toHaveBeenCalled()
    expect(catalog.products).toHaveBeenCalledExactlyOnceWith(true, true)
    expect(catalog.categories).toHaveBeenCalledExactlyOnceWith('preload')
  })
  it('keeps direct History independent and does not fetch restricted catalogs', async () => {
    await prepareLists(staff(true), 'history')
    await prepareLists(staff(false), 'overview')
    expect(catalog.products).not.toHaveBeenCalled()
    expect(catalog.categories).not.toHaveBeenCalled()
  })
  it('lets a failed optional read fall through to the page retry', async () => {
    const reader = staff(false)
    vi.mocked(reader.list).mockRejectedValueOnce(new Error('Offline'))
    await expect(prepareLists(reader, 'overview')).resolves.toBeUndefined()
  })
  it('shares pending and warm reads, bypasses on refresh, and expires', async () => {
    vi.useFakeTimers()
    const cache = new FirstPage<number>()
    let n = 0
    const load = () => Promise.resolve(++n)
    const request = cache.get(load, true)
    expect(cache.get(load, true)).toBe(request)
    expect(await request).toBe(1)
    expect(await cache.get(load, true)).toBe(1)
    expect(await cache.get(load, false)).toBe(2)
    vi.advanceTimersByTime(30_001)
    expect(cache.available).toBe(false)
    expect(await cache.get(load, true)).toBe(3)
    cache.clear()
    expect(cache.available).toBe(false)
  })
  it('detaches slow requests and ignores their late results after replacement', async () => {
    vi.useFakeTimers()
    const cache = new FirstPage<number>()
    let resolve!: (value: number) => void
    const old = new Promise<number>((done) => {
      resolve = done
    })
    const slow = cache.get(() => old, true)
    vi.advanceTimersByTime(preloadBudgetMs)
    expect(cache.available).toBe(false)
    const next = cache.get(async () => 1, true)
    resolve(0)
    await slow
    expect(cache.get(async () => 2, true)).toBe(next)
    await expect(
      cache.get(async () => {
        throw Error('offline')
      }, false),
    ).rejects.toThrow('offline')
    expect(cache.available).toBe(false)
  })
})

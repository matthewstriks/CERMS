import { useCallback, useEffect, useState } from 'react'
import { hasStaffPermission } from '../../../domain/staff-permissions'
import type { MembershipReader } from '../../../data/membership-contracts'
import { preloadBudgetMs, workspacePages } from '../../../data/workspace-pages'
import type { ModuleId } from './modules'

// Import modules without mounting screens, restoring drafts or acknowledging messages.
export const screens = {
  overview: () => import('../features/Activity'),
  activity: () => import('../features/Activity'),
  members: () => import('../features/Members'),
  sales: () => import('../features/PointOfSale'),
  registers: () => import('../features/Registers'),
  products: () => import('../features/Products'),
  history: () => import('../features/History'),
  staff: () => import('../features/Staff'),
  reports: () => import('../features/Reports'),
  messages: () => import('../features/Messages'),
  settings: () => import('../features/Settings'),
} satisfies Partial<Record<ModuleId, () => Promise<unknown>>>

export function prepareScreen(route: ModuleId, reader?: MembershipReader | null) {
  if (route !== 'events') void screens[route]().catch(() => {})
  // Get a head start on later visits after the first page expires.
  if (reader && route === 'members' && workspacePages.get(reader)?.members.available === false)
    void reader.list({ search: '', field: 'name', dnaOnly: false }, true).catch(() => {})
}

export function prepareSignIn() {
  void import('../App').catch(() => {})
  void import('../../../data/firebase-admissions').catch(() => {})
  prepareScreen('overview')
  prepareScreen('members')
}

export async function prepareLists(reader: MembershipReader, route: string) {
  const can = (key: 'processSales' | 'manageProducts' | 'deleteProducts') =>
    hasStaffPermission(reader.uid, key, reader.permissions)
  const tasks: Promise<unknown>[] = [
    screens.members(),
    reader.list({ search: '', field: 'name', dnaOnly: false }, true),
  ]
  // A direct launch into History must remain independent of the sales catalog.
  if (
    route !== 'history' &&
    (can('processSales') || can('manageProducts') || can('deleteProducts'))
  ) {
    if (can('processSales')) prepareScreen('sales')
    if (can('manageProducts') || can('deleteProducts')) prepareScreen('products')
    tasks.push(
      import('../../../data/firebase-catalog').then(async ({ createCatalog }) => {
        const catalog = createCatalog(reader)
        await Promise.allSettled([catalog.categories('preload'), catalog.products(true, true)])
      }),
    )
  }
  prepareScreen('registers')
  await Promise.allSettled(tasks)
}

// The existing Admissions screen owns its sole live subscription. Wait for its first
// result on the landing page, but never let a slow optional read lock out staff.
export function useWorkspaceStartup(reader: MembershipReader | null) {
  const [opened, setOpened] = useState(false)
  const [listsReady, setListsReady] = useState(false)
  const [visitsReady, setVisitsReady] = useState(false)
  const onVisitsReady = useCallback(() => setVisitsReady(true), [])
  const route = window.location.hash.slice(1)
  const landing = !route || route === 'overview' || route === 'activity'
  useEffect(() => {
    if (!reader) {
      setOpened(false)
      setListsReady(false)
      setVisitsReady(false)
      return
    }
    if (opened) return
    let active = true
    const timer = setTimeout(() => setOpened(true), preloadBudgetMs)
    void prepareLists(reader, route).then(() => {
      if (active) setListsReady(true)
    })
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [reader, opened, route])
  useEffect(() => {
    if (reader && listsReady && (!landing || visitsReady)) setOpened(true)
  }, [reader, listsReady, visitsReady, landing])
  return { opening: !!reader && !opened, landing, listsReady, onVisitsReady }
}

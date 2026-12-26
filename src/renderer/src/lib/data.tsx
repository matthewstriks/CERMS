import { dobVariants } from '../../../data/membership-search'
import { createContext, useContext, useEffect, useState } from 'react'
import type { DependencyList } from 'react'
import type { ClubRepository } from '../../../data/contracts'
import { diagnosticFailure } from '../../../shared/diagnostics'

export const RepositoryContext = createContext<ClubRepository | null>(null)
export function useRepository(): ClubRepository {
  const repository = useContext(RepositoryContext)
  if (!repository) throw new Error('Repository provider is missing')
  return repository
}
export function useQuery<T>(query: () => Promise<T>, dependencies: DependencyList) {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({
    loading: true,
  })
  useEffect(() => {
    let active = true
    setState({ loading: true })
    query()
      .then((data) => {
        if (active) setState({ data, loading: false })
      })
      .catch((error: unknown) => {
        diagnosticFailure('view.load', error)
        if (active)
          setState({ error: 'Unable to load this view. Please try again.', loading: false })
      })
    return () => {
      active = false
    }
  }, dependencies)
  return state
}
const dates = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
export function dateLabel(ms: number | null): string {
  return ms === null ? 'Not recorded' : dates.format(ms)
}
export function money(value: number | null): string {
  return value === null ? 'Not recorded' : dollars.format(value)
}

/** Format calendar dates without timezone conversion or changing their stored value. */
export function dobLabel(value: string | undefined): string {
  if (!value?.trim()) return 'Not recorded'
  try {
    const [year, month, day] = dobVariants(value)[0]!.split('-')
    return `${month}/${day}/${year}`
  } catch {
    return 'Invalid date'
  }
}

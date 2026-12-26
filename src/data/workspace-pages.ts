import type { QuerySnapshot } from 'firebase/firestore/lite'
import type { MembershipPage, MembershipReader } from './membership-contracts'

export const preloadBudgetMs = 2000
const pageLifetimeMs = 30_000

// At most one first page per list. Never cache authorization, searches or later pages.
// Expiration also detaches a hung preload, so it can't prevent a subsequent retry.
export class FirstPage<T> {
  private pending?: Promise<T>
  private expires = 0
  private timer?: ReturnType<typeof setTimeout>

  get(load: () => Promise<T>, reuse: boolean): Promise<T> {
    if (reuse && this.pending && this.available) return this.pending
    this.clear()
    const request = load()
    this.pending = request
    this.expires = Date.now() + preloadBudgetMs
    this.timer = setTimeout(() => this.clear(), preloadBudgetMs)
    void request.then(
      () => {
        if (this.pending !== request) return
        clearTimeout(this.timer)
        this.expires = Date.now() + pageLifetimeMs
        this.timer = setTimeout(() => this.clear(), pageLifetimeMs)
      },
      () => {
        if (this.pending === request) this.clear()
      },
    )
    return request
  }

  clear() {
    clearTimeout(this.timer)
    this.pending = undefined
  }

  get available() {
    return !!this.pending && Date.now() < this.expires
  }
}

export function createWorkspacePages() {
  const members = new FirstPage<MembershipPage>()
  const products = new FirstPage<QuerySnapshot>()
  const categories = new FirstPage<QuerySnapshot>()
  return {
    members,
    products,
    categories,
    clear() {
      members.clear()
      products.clear()
      categories.clear()
    },
  }
}

// Object identity separates even consecutive logins by the same person at the same club.
export const workspacePages = new WeakMap<
  Pick<MembershipReader, 'uid' | 'club'>,
  ReturnType<typeof createWorkspacePages>
>()

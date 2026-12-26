import {
  seedPractice,
  courseTabs,
  practiceStamp,
  type PracticeState,
  type PracticeDocument,
  type TrainingTrack,
} from '../domain/practice-training'

const hydrate = (value: any): any => {
  if (!value || typeof value !== 'object') return value
  if (value instanceof Blob || value instanceof Date) return value
  if (Array.isArray(value)) return value.map(hydrate)
  const result = Object.fromEntries(Object.entries(value).map(([k, v]) => [k, hydrate(v)]))
  if (typeof result.seconds === 'number')
    Object.defineProperty(result, 'toMillis', {
      value: () => result.seconds * 1000 + (result.nanoseconds ?? 0) / 1000000,
    })
  return result
}
const time = (v: any) =>
  v?.seconds !== undefined ? v.seconds * 1000 + (v.nanoseconds ?? 0) / 1000000 : v
export class PracticeDatabase {
  state: PracticeState
  private queue: Promise<unknown> = Promise.resolve()
  private listeners = new Set<() => void>()
  constructor(
    track: TrainingTrack,
    private persist: (s: PracticeState) => Promise<void> = async () => {},
    state?: PracticeState,
  ) {
    this.state = state ?? seedPractice(track)
  }
  subscribe(fn: () => void) {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }
  get(path: string) {
    return hydrate(structuredClone(this.state.documents[path])) as PracticeDocument | undefined
  }
  rows(path: string) {
    return Object.entries(this.state.documents)
      .filter(([p]) => p.startsWith(path + '/') && !p.slice(path.length + 1).includes('/'))
      .map(([p]) => ({ id: p.split('/').at(-1)!, data: this.get(p)! }))
  }
  version(path: string) {
    const stamp = practiceStamp(this.state.started + (this.state.documentVersions?.[path] ?? 0))
    return `${stamp.seconds}.${String(stamp.nanoseconds).padStart(9, '0')}`
  }
  async change<T>(fn: (state: PracticeState) => T | Promise<T>): Promise<T> {
    const task = this.queue
      .catch(() => {})
      .then(async () => {
        const next = structuredClone(this.state),
          result = await fn(next)
        next.revision++
        next.documentVersions ??= {}
        for (const [path, document] of Object.entries(next.documents))
          if (JSON.stringify(document) !== JSON.stringify(this.state.documents[path]))
            next.documentVersions[path] = next.revision
        await this.persist(next)
        this.state = next
        for (const notify of this.listeners) notify()
        return result
      })
    this.queue = task
    return task
  }
  reset() {
    return this.change((s) => Object.assign(s, seedPractice(s.track)))
  }
  mark(kind: 'visit' | 'tour', tab: string) {
    return this.change((s) => {
      if (!courseTabs(s.track).includes(tab))
        throw Error('This lesson belongs to another training course.')
      if (kind === 'tour' && !s.visited.includes(tab))
        throw Error('Open this tab before completing its lesson.')
      const list = kind === 'visit' ? s.visited : s.toured
      if (!list.includes(tab)) list.push(tab)
    })
  }
  /** Minimal injected Firestore contract used by the actual server-owned domain handlers. */
  admin() {
    const snapshot = (path: string, docs: PracticeState['documents']) => ({
      id: path.split('/').at(-1),
      exists: Object.hasOwn(docs, path),
      data: () => hydrate(structuredClone(docs[path])),
      ref: { path },
      updateTime: practiceStamp(this.state.started + (this.state.documentVersions?.[path] ?? 0)),
    })
    const query = (
      path: string,
      state: { filters: any[]; orders: any[]; limit?: number; after?: any } = {
        filters: [],
        orders: [],
      },
    ) => ({
      where: (field: string, op: string, value: any) =>
        query(path, { ...state, filters: [...state.filters, [field, op, value]] }),
      orderBy: (field: string, direction = 'asc') =>
        query(path, { ...state, orders: [...state.orders, [field, direction]] }),
      limit: (count: number) => query(path, { ...state, limit: count }),
      startAfter: (after: any) => query(path, { ...state, after }),
      read: (docs: PracticeState['documents']) => {
        const field = (p: string, d: any, k: string) =>
          k === '__name__' ? p.split('/').at(-1) : time(k.split('.').reduce((a, b) => a?.[b], d))
        let rows = Object.entries(docs).filter(
          ([p, d]) =>
            p.startsWith(path + '/') &&
            !p.slice(path.length + 1).includes('/') &&
            state.filters.every(([k, op, v]) =>
              op === 'array-contains'
                ? d[k]?.includes(v)
                : op === '=='
                  ? d[k] === v
                  : op === '>='
                    ? field(p, d, k) >= time(v)
                    : field(p, d, k) < time(v),
            ),
        )
        const orders = state.orders.length ? state.orders : [['__name__', 'asc']]
        rows.sort(([ap, ad], [bp, bd]) => {
          for (const [k, dir] of orders) {
            const a = field(ap, ad, k),
              b = field(bp, bd, k)
            if (a !== b) return (a < b ? -1 : 1) * (dir === 'desc' ? -1 : 1)
          }
          return ap.localeCompare(bp)
        })
        if (state.after) {
          const id = typeof state.after === 'string' ? state.after : state.after.id
          const at = rows.findIndex(([p]) => p.split('/').at(-1) === id)
          rows = rows.slice(at + 1)
        }
        const result = rows.slice(0, state.limit ?? Infinity).map(([p]) => snapshot(p, docs))
        return { docs: result, size: result.length, empty: !result.length }
      },
      get: async () => query(path, state).read(this.state.documents),
    })
    const db = {
      doc: (path: string) => ({ path, get: async () => snapshot(path, this.state.documents) }),
      collection: (path: string) => query(path),
      runTransaction: async (fn: any) =>
        this.change(async (s) => {
          let writing = false
          const tx = {
            get: async (ref: any) => {
              if (writing) throw Error('Practice transaction reads must precede writes.')
              return ref.read ? ref.read(s.documents) : snapshot(ref.path, s.documents)
            },
            create: (ref: any, data: any) => {
              writing = true
              if (Object.hasOwn(s.documents, ref.path))
                throw Error('This practice request already exists.')
              s.documents[ref.path] = structuredClone(data)
            },
            set: (ref: any, data: any) => {
              writing = true
              s.documents[ref.path] = structuredClone(data)
            },
            update: (ref: any, data: any) => {
              writing = true
              if (!s.documents[ref.path]) throw Error('Practice record no longer exists.')
              Object.assign(s.documents[ref.path]!, structuredClone(data))
            },
            delete: (ref: any) => {
              writing = true
              delete s.documents[ref.path]
            },
          }
          return fn(tx)
        }),
    }
    return db
  }
  timestamp() {
    return practiceStamp(Date.now())
  }
}
export async function openPracticeDatabase(track: TrainingTrack) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open('cerms5-practice-v2', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('workspace')
    r.onerror = () => reject(Error('The practice database could not open.'))
    r.onsuccess = () => resolve(r.result)
  })
  const initial = await new Promise<PracticeState | undefined>((resolve, reject) => {
    const tx = db.transaction('workspace')
    const r = tx.objectStore('workspace').get('current')
    tx.oncomplete = () => resolve(r.result)
    tx.onerror = () => reject(tx.error)
  })
  const persist = (s: PracticeState) =>
    new Promise<void>((resolve, reject) => {
      const tx = db.transaction('workspace', 'readwrite')
      tx.objectStore('workspace').put(s, 'current')
      tx.oncomplete = () => resolve()
      tx.onerror = tx.onabort = () => reject(Error('The practice change was not saved.'))
    })
  const state = initial?.version === 2 && initial.track === track ? initial : seedPractice(track)
  await persist(state)
  return { database: new PracticeDatabase(track, persist, state), close: () => db.close() }
}

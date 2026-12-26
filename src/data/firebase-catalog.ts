import { practiceService } from './practice-services'
import { workspacePages } from './workspace-pages'
import { listPageSize } from '../domain/pagination'
import { instrumentOperations } from '../shared/diagnostics'
import { productImageClient } from './firebase-product-images'
import { readStaffPermissions } from './firebase-staff-permissions'
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  orderBy,
  limit,
  startAfter,
  type QueryDocumentSnapshot,
} from 'firebase/firestore/lite'
import { getFirebaseServices } from './firebase-membership'
import type { MembershipReader } from './membership-contracts'
import {
  canManageCatalog,
  canDeleteProducts,
  catalogCommit,
  isCatalogCommit,
  deleteProductCommit,
  type CatalogKind,
} from '../shared/catalog-policy'
import {
  validCategory,
  validProduct,
  type CatalogCategory,
  type CatalogProduct,
  type CatalogRecord,
} from '../domain/catalog'
import { readVersionedDocument } from './firebase-versioned-document'
function live_createCatalog(reader: Pick<MembershipReader, 'uid' | 'club'>) {
  const { auth, db } = getFirebaseServices()
  let cursor: QueryDocumentSnapshot | undefined
  const pages = workspacePages.get(reader)
  let checking: Promise<void> | undefined
  function session(write: boolean | 'delete' = false) {
    if (write) return checkAccess(write)
    // Concurrent category and product reads share only the in-flight check.
    return (checking ??= checkAccess(false).finally(() => {
      checking = undefined
    }))
  }
  async function checkAccess(write: boolean | 'delete') {
    if (auth.currentUser?.uid !== reader.uid) throw new Error('Sign in again to manage products.')
    const [profile, permissions] = await Promise.all([
      getDoc(doc(db, 'users', reader.uid)),
      readStaffPermissions(reader.uid, reader.club),
    ])
    if (
      (pages && workspacePages.get(reader) !== pages) ||
      !profile.exists() ||
      profile.data().access !== reader.club ||
      !(write === 'delete'
        ? canDeleteProducts(reader.uid, reader.club, permissions)
        : canManageCatalog(reader.uid, reader.club, permissions) ||
          (!write &&
            (permissions.editMembers ||
              permissions.processSales ||
              permissions.deleteProducts ||
              permissions.manageDiscountCodes))) ||
      auth.currentUser?.uid !== reader.uid
    )
      throw new Error(
        'Business admin access is required for this system. Sign in again if your access changed.',
      )
  }
  function readPage(kind: CatalogKind, after: QueryDocumentSnapshot | undefined, reuse: boolean) {
    const load = () =>
      getDocs(
        query(
          collection(db, 'system', reader.club, kind),
          orderBy('name'),
          ...(after ? [startAfter(after)] : []),
          limit(listPageSize),
        ),
      )
    return after || !pages ? load() : pages[kind].get(load, reuse)
  }
  function read<T>(
    snapshot: QueryDocumentSnapshot,
    valid: (d: unknown) => boolean,
  ): CatalogRecord<T> {
    const { version, updatedAt: _time, updatedBy: _actor, ...data } = snapshot.data()
    if (!Number.isSafeInteger(version) || version < 1 || !valid(data))
      throw new Error('A catalog record has an unsupported format. No records were changed.')
    return { id: snapshot.id, version, data: data as T }
  }
  return instrumentOperations('products', {
    ...productImageClient(reader),
    async removeProduct(id: string, priorVersion: number): Promise<void> {
      await session('delete')
      const path = `system/${reader.club}/products/${id}`
      const before = await readVersionedDocument(path)
      if (!before) return
      if (Number(before.fields.version?.integerValue) !== priorVersion)
        throw new Error('This product changed. Refresh the catalog before deleting it.')
      await session('delete')
      let response: Response | undefined
      try {
        response = await fetch(
          'https://firestore.googleapis.com/v1/projects/cerms-7af24/databases/cerms/documents:commit',
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${await auth.currentUser!.getIdToken()}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(deleteProductCommit(reader.club, id, before.updateTime)),
          },
        )
      } catch {
        /* Confirm an uncertain deletion below. */
      }
      pages?.products.clear()
      if (response?.ok || !(await readVersionedDocument(path))) return
      throw new Error(
        'Deletion was not confirmed. The product may have changed or deletion may not be permitted. Refresh and try again.',
      )
    },
    async categories(
      mode: 'fresh' | 'reuse' | 'preload' = 'fresh',
    ): Promise<CatalogRecord<CatalogCategory>[]> {
      await session()
      const rows: CatalogRecord<CatalogCategory>[] = []
      let after: QueryDocumentSnapshot | undefined
      do {
        const result = await readPage('categories', after, mode !== 'fresh')
        rows.push(...result.docs.map((d) => read<CatalogCategory>(d, validCategory)))
        if (mode === 'preload' || result.size < listPageSize) {
          await session()
          return rows
        }
        after = result.docs.at(-1)
      } while (rows.length < 1000)
      throw new Error('This catalog exceeds 1,000 categories. Contact your administrator.')
    },
    async products(reset = false, reuseFirstPage = false) {
      await session()
      const result = await readPage('products', reset ? undefined : cursor, reuseFirstPage)
      await session()
      cursor = result.docs.at(-1)
      return {
        rows: result.docs.map((d) => read<CatalogProduct>(d, validProduct)),
        more: result.size === listPageSize,
      }
    },
    async save(
      kind: CatalogKind,
      id: string,
      data: CatalogProduct | CatalogCategory,
      priorVersion: number,
    ): Promise<number> {
      await session(true)
      const version = priorVersion + 1
      const body = JSON.stringify(
        catalogCommit(reader.club, kind, id, { ...data }, version, reader.uid),
      )
      if (!isCatalogCommit(body)) throw new Error('Check the product fields before saving.')
      const ref = doc(db, 'system', reader.club, kind, id)
      const matches = (saved: Record<string, unknown>) =>
        saved.version === version &&
        saved.updatedBy === reader.uid &&
        Object.entries(data).every(([k, v]) => JSON.stringify(v) === JSON.stringify(saved[k]))
      // A retry with an unchanged request cannot create another product or overwrite newer data.
      const before = await getDoc(ref)
      if (before.exists() && matches(before.data())) return version
      if ((before.exists() ? before.data().version : 0) !== priorVersion)
        throw new Error(
          'This item changed since you opened it. Close the editor and refresh before trying again.',
        )
      let response: Response | undefined
      try {
        response = await fetch(
          'https://firestore.googleapis.com/v1/projects/cerms-7af24/databases/cerms/documents:commit',
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${await auth.currentUser!.getIdToken()}`,
              'Content-Type': 'application/json',
            },
            body,
          },
        )
      } catch {
        /* Confirm an uncertain commit using the same ID/version. */
      }
      pages?.[kind].clear()
      if (response?.ok) return version
      const saved = await getDoc(ref)
      if (saved.exists() && matches(saved.data())) return version
      if (saved.exists() && saved.data().version !== priorVersion)
        throw new Error(
          'Another admin changed this item. Close the editor and refresh to see their changes.',
        )
      throw new Error(
        'Save was not confirmed. Check your connection and catalog permissions, then retry with the same details.',
      )
    },
  })
}
export type CatalogClient = ReturnType<typeof createCatalog>

export function createCatalog(
  ...args: Parameters<typeof live_createCatalog>
): ReturnType<typeof live_createCatalog> {
  const practice = practiceService('createCatalog', args)
  return practice === undefined
    ? live_createCatalog(...args)
    : (practice as ReturnType<typeof live_createCatalog>)
}

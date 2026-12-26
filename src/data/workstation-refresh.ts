import { EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth'
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  startAfter,
  where,
  type QueryDocumentSnapshot,
} from 'firebase/firestore/lite'
import { getFirebaseServices, loadMembershipSession } from './firebase-membership'
import type { MembershipReader } from './membership-contracts'
import { admissionFromLegacy } from '../domain/admissions'
import { listPageSize } from '../domain/pagination'

// A fresh Lite query is independent of the pre-sleep Listen stream and its cache.
// Pass only deadlines to the desktop, never visit IDs or member data.
export async function refreshWorkstation(
  previous: MembershipReader,
  password: string | undefined,
  signal: AbortSignal,
) {
  const { auth, db } = getFirebaseServices()
  const user = auth.currentUser
  if (!user || user.uid !== previous.uid) throw Error('Session changed')
  const check = () => {
    signal.throwIfAborted()
    if (auth.currentUser !== user || user.uid !== previous.uid) throw Error('Session changed')
  }
  check()
  if (password !== undefined) {
    if (!user.email || !password) throw Error('Sign in again')
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password))
    check()
  }
  await user.getIdToken(true)
  check()
  const profile = await getDoc(doc(db, 'users', previous.uid))
  check()
  if (!profile.exists() || profile.data().access !== previous.club) throw Error('Business changed')
  const times: number[] = []
  let cursor: QueryDocumentSnapshot | undefined
  do {
    const result = await getDocs(
      query(
        collection(db, 'activity'),
        where('active', '==', true),
        where('access', '==', previous.club),
        ...(cursor ? [startAfter(cursor)] : []),
        limit(listPageSize),
      ),
    )
    check()
    for (const document of result.docs) {
      const visit = admissionFromLegacy(document.id, document.data(), previous.club)
      if (visit.active && visit.rentalEnabled && visit.expiresAt !== null)
        times.push(visit.expiresAt)
    }
    cursor = result.size === listPageSize ? result.docs.at(-1) : undefined
  } while (cursor)
  const next = await loadMembershipSession(previous)
  try {
    check()
    return { next, times }
  } catch (error) {
    next.close()
    throw error
  }
}

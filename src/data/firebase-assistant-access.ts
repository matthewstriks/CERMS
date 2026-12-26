import { doc, getDoc } from 'firebase/firestore/lite'
import { getFirebaseServices } from './firebase-membership'
import { readStaffPermissions } from './firebase-staff-permissions'
import type { AssistantAccessSnapshot } from '../shared/assistant-access'

/** Fresh named-cerms reads only. No sign-in writes, identity changes or customer reads. */
export async function readAssistantAccessSnapshot(): Promise<AssistantAccessSnapshot | null> {
  const { auth, db } = getFirebaseServices()
  const user = auth.currentUser
  if (!user) return null
  const profile = await getDoc(doc(db, 'users', user.uid))
  const business: unknown = profile.data()?.access
  if (!profile.exists() || typeof business !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(business))
    throw new Error('Current business access could not be verified.')
  const permissions = await readStaffPermissions(user.uid, business)
  const current = await getDoc(doc(db, 'users', user.uid))
  if (auth.currentUser !== user || !current.exists() || current.data()?.access !== business)
    throw new Error('Your session or business changed while checking permissions.')
  return { uid: user.uid, business, permissions }
}

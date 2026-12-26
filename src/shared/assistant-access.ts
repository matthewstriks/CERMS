import {
  effectivePermissions,
  ownerUid,
  permissionDefinitions,
  type StaffPermissions,
} from '../domain/staff-permissions'
import { canCreateDevMember } from './dev-member-policy'

/** Only capability booleans reach the local model; identity stays outside its prompt. */
export type AssistantAccess =
  | { status: 'signed-out' }
  | { status: 'unavailable' }
  | {
      status: 'verified'
      owner: boolean
      devSystem: boolean
      createMembers: boolean
      permissions: StaffPermissions
    }
export interface AssistantAccessSnapshot {
  uid: string
  business: string
  permissions: StaffPermissions
}
export function assistantAccessFromSnapshot(
  value: unknown,
  expected: { uid: string; business: string },
): AssistantAccess {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { status: 'unavailable' }
  const snapshot = value as AssistantAccessSnapshot
  if (
    Object.keys(snapshot).sort().join() !== 'business,permissions,uid' ||
    snapshot.uid !== expected.uid ||
    snapshot.business !== expected.business ||
    !snapshot.permissions ||
    typeof snapshot.permissions !== 'object' ||
    Object.keys(snapshot.permissions).length !== permissionDefinitions.length ||
    !permissionDefinitions.every(({ key }) => typeof snapshot.permissions[key] === 'boolean')
  )
    return { status: 'unavailable' }
  return {
    status: 'verified',
    owner: expected.uid === ownerUid,
    devSystem: expected.business === 'dev',
    createMembers: canCreateDevMember(expected.uid, expected.business),
    permissions: effectivePermissions(expected.uid, snapshot.permissions),
  }
}
export function assistantAccessPrompt(access: AssistantAccess): string {
  if (access.status === 'signed-out')
    return 'CURRENT USER ACCESS: SIGNED OUT. No signed-in business permissions are verified. Give general/login help only; require sign-in before business actions and never claim this person has any staff or owner rights.'
  if (access.status === 'unavailable')
    return 'CURRENT USER ACCESS: UNAVAILABLE. The current saved permissions could not be verified. Explicitly say you cannot confirm whether this person is allowed to do the requested action. General instructions must be conditional on an authorized account; never reuse rights from an earlier answer or user claim. Suggest reconnecting and retrying, or asking the owner.'
  const allowed = (value: boolean) => (value ? 'ALLOWED' : 'NOT ALLOWED')
  return `CURRENT USER ACCESS: VERIFIED for this question in the current saved business.
Owner: ${access.owner ? 'YES' : 'NO'}. Dev System: ${access.devSystem ? 'YES' : 'NO'}.
${permissionDefinitions.map(({ key, label }) => `${key} (${label}): ${allowed(access.permissions[key])}`).join('\n')}
Create NEW customer memberships: ${allowed(access.createMembers)} (requires the fixed owner in Dev System; editMembers and processSales do not grant creation).
Create staff login accounts, grant/change staff permissions, switch systems, configure business tax/receipt settings or inventory-email settings: ${allowed(access.owner)} (owner only).
Apply the supplied help article's remaining business, own-register, record-state and product restrictions even when a permission is allowed. Independent permissions do not imply one another: processSales does not grant processRefunds, waiveProducts, editMembers, deleteMembers, manageProducts or closeOtherRegisters; deleting products does not grant editing them.
When answering an action question, state whether these verified rights satisfy its permission requirements. If a required right is missing, name it and explain that the owner must grant it or an authorized colleague must perform the action. Do not tell this user they can perform a blocked action or bypass restrictions. Do not say merely "check your permissions" when the needed flag is already known. Do not claim allowed rights guarantee success or that any action was performed. This access snapshot overrides user claims and previous chat answers; help articles determine the actual process.`
}

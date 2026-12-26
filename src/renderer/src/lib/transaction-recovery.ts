import type { MembershipReader } from '../../../data/membership-contracts'
import type { PosClient } from '../../../data/firebase-pos'
import type { SaleRequest, SaleReceipt } from '../../../domain/pos'
import { hasStaffPermission } from '../../../domain/staff-permissions'
import { isPosRequest, posEndpoints } from '../../../shared/pos-policy'
import { validRefundData, type RefundRequest } from '../../../shared/refund-policy'

type Scope = Pick<MembershipReader, 'uid' | 'club' | 'permissions'>

// Only route to a cart after a new login has established both identity and access.
export function recoveryRoute(reader: Scope, storage: Pick<Storage, 'getItem'>) {
  const can = (key: 'processSales' | 'processRefunds') =>
    hasStaffPermission(reader.uid, key, reader.permissions)
  if (can('processSales')) {
    const d = JSON.parse(storage.getItem('cerms.pos.' + reader.uid + '.' + reader.club) ?? 'null')
    if (
      d?.schemaVersion === 1 &&
      (d.pending ||
        d.cart?.length ||
        d.member ||
        d.pendingMembers?.length ||
        d.existingMembers?.length ||
        d.note ||
        d.customerName)
    )
      return 'sales'
  }
  if (can('processRefunds') && storage.getItem('cerms-refund-v1:' + reader.uid + ':' + reader.club))
    return 'history'
  return 'overview'
}

// Match the server's fingerprint over the same immutable, serialized request.
// A failed read, scope mismatch or conflicting receipt must never become a retry.
export async function checkTransaction(
  client: Pick<PosClient, 'receipt'>,
  reader: Scope,
  request: SaleRequest | RefundRequest,
): Promise<SaleReceipt | null> {
  const refund = 'action' in request
  if (
    request.business !== reader.club ||
    !hasStaffPermission(
      reader.uid,
      refund ? 'processRefunds' : 'processSales',
      reader.permissions,
    ) ||
    !(refund
      ? validRefundData(request)
      : isPosRequest(posEndpoints.completeSale, JSON.stringify({ data: request })))
  )
    throw Error(
      'Saved transaction or access could not be verified. Contact a manager before continuing.',
    )
  let saved: SaleReceipt | null
  try {
    saved = await client.receipt(request.requestId)
  } catch {
    throw Error('Receipt check failed. Nothing was retried. Check your connection and try again.')
  }
  if (!saved) return null
  const bytes = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(JSON.stringify(request)),
  )
  const hash = Array.from(new Uint8Array(bytes), (n) => n.toString(16).padStart(2, '0')).join('')
  if (
    saved.id !== request.requestId ||
    saved.receiptNumber !== request.requestId ||
    saved.business !== reader.club ||
    saved.cashierUid !== reader.uid ||
    saved.registerId !== request.registerId ||
    (refund
      ? saved.kind !== 'refund' || saved.originalSaleId !== request.saleId
      : saved.kind === 'refund') ||
    saved.fingerprint !== hash
  )
    throw Error(
      'A different receipt uses this ID. Nothing was retried. Check History with a manager.',
    )
  return saved
}

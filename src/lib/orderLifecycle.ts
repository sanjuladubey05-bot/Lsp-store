import type { OrderLifecycleStatus } from '../types/index.ts';

export const TERMINAL_ORDER_STATUSES: ReadonlySet<OrderLifecycleStatus> = new Set([
  'COMPLETED',
  'CANCELLED',
  'REFUNDED',
]);

const ALLOWED_TRANSITIONS: Record<OrderLifecycleStatus, ReadonlySet<OrderLifecycleStatus>> = {
  PENDING_PAYMENT: new Set(['PAYMENT_VERIFIED', 'PAYMENT_FAILED', 'CANCELLED']),
  PAYMENT_VERIFIED: new Set(['PROCESSING', 'ON_HOLD', 'MANUAL_REVIEW', 'REFUND_PENDING']),
  PROCESSING: new Set(['SUPPLIER_SUBMITTED', 'SUPPLIER_FAILED', 'ON_HOLD', 'MANUAL_REVIEW']),
  SUPPLIER_SUBMITTED: new Set(['COMPLETED', 'SUPPLIER_FAILED', 'ON_HOLD', 'MANUAL_REVIEW']),
  SUPPLIER_FAILED: new Set(['PROCESSING', 'MANUAL_REVIEW', 'REFUND_PENDING', 'ON_HOLD']),
  ON_HOLD: new Set(['PROCESSING', 'SUPPLIER_SUBMITTED', 'MANUAL_REVIEW', 'COMPLETED', 'REFUND_PENDING', 'CANCELLED']),
  MANUAL_REVIEW: new Set(['PROCESSING', 'SUPPLIER_SUBMITTED', 'COMPLETED', 'REFUND_PENDING', 'CANCELLED']),
  PAYMENT_FAILED: new Set(['CANCELLED']),
  REFUND_PENDING: new Set(['REFUNDED', 'MANUAL_REVIEW']),
  COMPLETED: new Set(['REFUND_PENDING']), // Only admin can initiate a post-completion refund review
  CANCELLED: new Set([]),
  REFUNDED: new Set([]),
};

export function isTerminalOrderStatus(status: OrderLifecycleStatus): boolean {
  return TERMINAL_ORDER_STATUSES.has(status);
}

/**
 * Validates whether an order can transition from `currentStatus` to `nextStatus`.
 * Important invariant: An order can NEVER jump straight from PENDING_PAYMENT to COMPLETED,
 * and SUPPLIER_SUBMITTED is distinct from COMPLETED until actual supplier delivery is confirmed.
 */
export function canTransitionOrderStatus(
  currentStatus: OrderLifecycleStatus,
  nextStatus: OrderLifecycleStatus,
  isAdminOverride = false
): boolean {
  if (currentStatus === nextStatus) return true;

  // Never allow jumping from PENDING_PAYMENT or PAYMENT_FAILED to COMPLETED even for admin without payment verification
  if (
    (currentStatus === 'PENDING_PAYMENT' || currentStatus === 'PAYMENT_FAILED') &&
    (nextStatus === 'COMPLETED' || nextStatus === 'SUPPLIER_SUBMITTED' || nextStatus === 'PROCESSING')
  ) {
    return false;
  }

  if (ALLOWED_TRANSITIONS[currentStatus]?.has(nextStatus)) {
    return true;
  }

  // Admins can move verified/processing/on-hold orders to MANUAL_REVIEW, ON_HOLD, COMPLETED (manual fulfilment), or REFUNDED
  if (
    isAdminOverride &&
    currentStatus !== 'PENDING_PAYMENT' &&
    currentStatus !== 'PAYMENT_FAILED' &&
    currentStatus !== 'CANCELLED' &&
    currentStatus !== 'REFUNDED'
  ) {
    return true;
  }

  return false;
}

/**
 * Maps MooGold supplier order status response strings to internal OrderLifecycleStatus.
 * Critically: 'processing' or 'accepted' stays in SUPPLIER_SUBMITTED, NEVER COMPLETED.
 */
export function mapMooGoldDeliveryStatus(supplierStatusRaw: string): OrderLifecycleStatus {
  const normalized = supplierStatusRaw.trim().toLowerCase();
  if (normalized === 'completed' || normalized === 'delivered') {
    return 'COMPLETED';
  }
  if (normalized === 'processing' || normalized === 'sending' || normalized === 'pending' || normalized === 'accepted') {
    return 'SUPPLIER_SUBMITTED';
  }
  if (normalized === 'refunded' || normalized === 'cancelled') {
    return 'REFUND_PENDING';
  }
  if (normalized === 'incorrect-details' || normalized === 'failed' || normalized === 'error') {
    return 'SUPPLIER_FAILED';
  }
  return 'MANUAL_REVIEW';
}

import { INQUIRY_STATUSES, ORDER_STATUSES } from '@nova/shared'

export { INQUIRY_STATUSES, ORDER_STATUSES }

export const ORDER_STATUS_SET = new Set(ORDER_STATUSES)

export const ALLOWED_ORDER_TRANSITIONS = Object.freeze({
  new: new Set(['preparing', 'cancelled']),
  preparing: new Set(['ready', 'cancelled']),
  ready: new Set(['out_for_delivery', 'cancelled']),
  out_for_delivery: new Set(['delivered']),
  delivered: new Set(),
  cancelled: new Set(),
})

export const INQUIRY_STATUS_SET = new Set(INQUIRY_STATUSES)

export const SETTINGS_KEYS = Object.freeze([
  'store',
  'payments',
  'delivery',
  'accounting',
  'notifications',
  'privacy',
])
export const SETTINGS_KEY_SET = new Set(SETTINGS_KEYS)

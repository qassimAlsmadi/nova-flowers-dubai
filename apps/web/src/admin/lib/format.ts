import { formatAED } from '@nova/shared'

export function formatCents(value: number) {
  return formatAED(value / 100)
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat('ar-AE', { dateStyle: 'short' }).format(new Date(value))
}

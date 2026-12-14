import { formatAED } from '@nova/shared'

export function formatCents(value: number) {
  return formatAED(value / 100)
}

export function formatPercent(value: number) {
  return `${new Intl.NumberFormat('ar-AE', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value)}٪`
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat('ar-AE', { dateStyle: 'short' }).format(new Date(value))
}

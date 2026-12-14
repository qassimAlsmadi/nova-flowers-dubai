import { PRODUCT_CATEGORIES } from '@nova/shared'
import type { Product, ProductCategory } from '@nova/shared'

const apiBase = import.meta.env.VITE_API_BASE_URL ?? ''

export const isApiConfigured = Boolean(apiBase)

interface InquiryInput {
  customerName: string
  phone: string
  topic: string
  message: string
  privacyConsent: boolean
}

function readProductCategory(value: unknown): ProductCategory | undefined {
  return PRODUCT_CATEGORIES.find((category) => category === value)
}

export function toStorefrontProduct(item: unknown): Product | null {
  if (!item || typeof item !== 'object') return null
  const product = item as Record<string, unknown>
  if (
    typeof product.id !== 'string' ||
    typeof product.name !== 'string' ||
    typeof product.priceCents !== 'number' ||
    !Number.isSafeInteger(product.priceCents) ||
    typeof product.image !== 'string' ||
    typeof product.quantity !== 'number' ||
    product.quantity <= 0
  ) {
    return null
  }
  const category = readProductCategory(product.category)
  if (!category) return null

  return {
    id: product.id,
    name: product.name,
    category,
    price: product.priceCents / 100,
    image: product.image,
    color: 'blush',
  }
}

export async function fetchLiveCatalog(): Promise<Product[]> {
  const response = await fetch(`${apiBase}/api/v1/catalog`, {
    headers: { Accept: 'application/json' },
  })
  if (!(response.headers.get('content-type') ?? '').includes('application/json')) {
    throw new Error('استجابة كتالوج غير صالحة.')
  }
  const payload = await response.json() as { mode?: unknown; products?: unknown }
  if (!response.ok) throw new Error('تعذر تحميل كتالوج المتجر.')
  if (payload.mode !== 'live' || !Array.isArray(payload.products)) {
    throw new Error('استجابة كتالوج غير صالحة.')
  }
  return payload.products
    .map(toStorefrontProduct)
    .filter((product): product is Product => product !== null)
}

export async function submitInquiry(data: InquiryInput) {
  const response = await fetch(`${apiBase}/api/v1/inquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  if (!(response.headers.get('content-type') ?? '').includes('application/json')) {
    throw new Error('خدمة الطلبات غير متصلة حالياً. حاول لاحقاً أو تواصل مع المتجر.')
  }
  const payload = await response.json() as { error?: { message?: string }; notice?: string }
  if (!response.ok) throw new Error(payload.error?.message ?? 'تعذر تسجيل الاستفسار.')
  return payload.notice ?? 'تم تسجيل استفسارك.'
}

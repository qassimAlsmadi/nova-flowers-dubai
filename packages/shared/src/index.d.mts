export type ProductCategory = 'باقات' | 'نباتات داخلية' | 'ورد موسمي'

export interface Product {
  id: number | string
  name: string
  category: ProductCategory
  price: number
  oldPrice?: number
  color: string
  label?: string
  image: string
}

export interface ApiHealthResponse {
  status: 'ok'
  service: 'nova-api'
}

export interface DemoCatalogResponse {
  mode: 'demo'
  products: readonly Product[]
}

export interface LiveCatalogProduct {
  id: string
  sku: string
  name: string
  category: ProductCategory
  priceCents: number
  image: string
  quantity: number
}

export interface LiveCatalogResponse {
  mode: 'live'
  products: readonly LiveCatalogProduct[]
}

export const API_ROUTES: Readonly<{
  health: '/api/v1/health'
  catalog: '/api/v1/catalog'
}>

export const PRODUCT_CATEGORIES: readonly ProductCategory[]
export const DEMO_PRODUCTS: readonly Product[]
export const API_HEALTH_RESPONSE: Readonly<ApiHealthResponse>
export function formatAED(price: number): string

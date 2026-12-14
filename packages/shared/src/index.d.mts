export type ProductCategory = 'باقات' | 'نباتات داخلية' | 'ورد موسمي'

export type OrderStatus =
  | 'new'
  | 'preparing'
  | 'ready'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled'

export type InquiryStatus = 'new' | 'in_progress' | 'resolved' | 'closed'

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

export interface ApiErrorPayload {
  error?: {
    code?: string
    message?: string
  }
}

export interface AdminProduct {
  id: string
  sku: string
  name: string
  category: string
  priceCents: number
  image: string
  active: boolean
  quantity: number
  lowStockThreshold: number
  updatedAt?: string
}

export interface AdminOrderItem {
  productId: string
  sku: string
  name: string
  quantity: number
  unitPriceCents: number
}

export interface AdminOrder {
  id: string
  orderNumber: string
  customer: string
  phone: string
  items: AdminOrderItem[]
  totalCents: number
  status: OrderStatus
  paymentStatus: string
  deliveryStatus: string
  createdAt: string
  updatedAt?: string
}

export interface AdminCustomer {
  id: string
  name: string
  phone: string
  created_at: string
  order_count: number
}

export interface AdminInquiry {
  id: string
  topic: string
  message: string
  status: InquiryStatus
  created_at: string
  customer_name: string
  customer_phone: string
}

export interface DailySalesPoint {
  label: string
  sales_cents: number
  orders_count: number
  share_percent: number
}

export interface TopProduct {
  name: string
  quantity: number
  revenue_cents: number
  share_percent: number
}

export interface AdminDashboardData {
  salesTodayCents: number
  ordersToday: number
  saleOrdersToday: number
  newOrdersToday: number
  ordersLast7Days: { status: OrderStatus; count: number }[]
  lowStockCount: number
  outOfStockCount: number
  recentOrders: AdminOrder[]
  dailySales: DailySalesPoint[]
  topProducts: TopProduct[]
}

export interface AdminReportsData {
  period: '7d'
  orders_count: number
  gross_sales_cents: number
  paid_sales_cents: number
  customer_count: number
  cancelled_count: number
  average_order_cents: number
  daily: DailySalesPoint[]
  statusCounts: { status: OrderStatus; count: number }[]
  topProducts: TopProduct[]
}

export interface PaymentProvider {
  id: string
  name: string
  methods: string[]
}

export interface DeliveryProvider {
  id: string
  name: string
  scope: string
}

export interface AccountingProvider {
  id: string
  name: string
}

export interface AdminProviders {
  payments: PaymentProvider[]
  delivery: DeliveryProvider[]
  accounting: AccountingProvider[]
}

export interface AdminSettingsResponse {
  settings: Record<string, unknown>
  providers: AdminProviders
}

export const API_ROUTES: Readonly<{
  health: '/api/v1/health'
  catalog: '/api/v1/catalog'
}>

export const PRODUCT_CATEGORIES: readonly ProductCategory[]
export const ORDER_STATUSES: readonly OrderStatus[]
export const INQUIRY_STATUSES: readonly InquiryStatus[]
export const DEMO_PRODUCTS: readonly Product[]
export const API_HEALTH_RESPONSE: Readonly<ApiHealthResponse>
export function formatAED(price: number): string

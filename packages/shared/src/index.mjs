export const API_ROUTES = Object.freeze({
  health: '/api/v1/health',
  catalog: '/api/v1/catalog',
})

export const PRODUCT_CATEGORIES = Object.freeze([
  'باقات',
  'نباتات داخلية',
  'ورد موسمي',
])

export const ORDER_STATUSES = Object.freeze([
  'new',
  'preparing',
  'ready',
  'out_for_delivery',
  'delivered',
  'cancelled',
])

export const INQUIRY_STATUSES = Object.freeze([
  'new',
  'in_progress',
  'resolved',
  'closed',
])

export const DEMO_PRODUCTS = Object.freeze([
  { id: 1, name: 'باقة نَسَم', category: 'باقات', price: 49, oldPrice: 59, color: 'blush', label: 'تصميم موسمي', image: '/images/rose-collection.jpg' },
  { id: 2, name: 'وردة الأحلام', category: 'ورد موسمي', price: 35, color: 'lavender', image: '/images/blush-rose.jpg' },
  { id: 3, name: 'توليب الربيع', category: 'ورد موسمي', price: 42, color: 'gold', image: '/images/pink-tulip.jpg' },
  { id: 4, name: 'نبتة ظل خضراء', category: 'نباتات داخلية', price: 68, color: 'violet', image: '/images/botanical-leaves.jpg' },
  { id: 5, name: 'باقة الفرح', category: 'باقات', price: 55, color: 'cream', image: '/images/bouquet-editorial.jpg' },
  { id: 6, name: 'زهور ذهبية', category: 'ورد موسمي', price: 28, color: 'pink', image: '/images/golden-flowers.jpg' },
].map((product) => Object.freeze(product)))

export const API_HEALTH_RESPONSE = Object.freeze({
  status: 'ok',
  service: 'nova-api',
})

export function formatAED(price) {
  return new Intl.NumberFormat('ar-AE', {
    style: 'currency',
    currency: 'AED',
    maximumFractionDigits: 0,
  }).format(price)
}

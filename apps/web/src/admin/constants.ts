import type { OrderStatus } from '@nova/shared'

export type ViewKey =
  | 'overview'
  | 'orders'
  | 'products'
  | 'inventory'
  | 'customers'
  | 'delivery'
  | 'accounting'
  | 'reports'
  | 'data'
  | 'settings'

export type IconName =
  | 'home'
  | 'orders'
  | 'products'
  | 'inventory'
  | 'customers'
  | 'delivery'
  | 'accounting'
  | 'reports'
  | 'settings'
  | 'search'
  | 'bell'
  | 'chevron'
  | 'trend'
  | 'bag'
  | 'clock'
  | 'warning'
  | 'arrow'
  | 'close'
  | 'calendar'
  | 'download'
  | 'link'
  | 'check'

export const navigation: { key: ViewKey; label: string; icon: IconName }[] = [
  { key: 'overview', label: 'نظرة عامة', icon: 'home' },
  { key: 'orders', label: 'الطلبات', icon: 'orders' },
  { key: 'products', label: 'المنتجات', icon: 'products' },
  { key: 'inventory', label: 'المخزون', icon: 'inventory' },
  { key: 'customers', label: 'العملاء', icon: 'customers' },
  { key: 'delivery', label: 'التوصيل', icon: 'delivery' },
  { key: 'accounting', label: 'المحاسبة', icon: 'accounting' },
  { key: 'reports', label: 'التقارير', icon: 'reports' },
  { key: 'data', label: 'البيانات والنسخ', icon: 'download' },
  { key: 'settings', label: 'الإعدادات', icon: 'settings' },
]

export const sectionTitles: Record<ViewKey, { title: string; description: string }> = {
  overview: { title: 'نظرة عامة', description: 'ملخص سريع لأداء المتجر وحركة اليوم.' },
  orders: { title: 'الطلبات', description: 'متابعة الطلبات وحالات تجهيزها وتوصيلها.' },
  products: { title: 'المنتجات', description: 'إدارة كتالوج منتجات المتجر وأسعاره.' },
  inventory: { title: 'المخزون', description: 'مستويات المخزون وحركات التسوية المسجلة.' },
  customers: { title: 'العملاء', description: 'سجل العملاء وطلبات الاستفسار.' },
  delivery: { title: 'التوصيل', description: 'خدمات التوصيل ومتابعة الشحنات.' },
  accounting: { title: 'المحاسبة', description: 'حالة الربط المحاسبي وخطوات التكامل المقترحة.' },
  reports: { title: 'التقارير', description: 'مؤشرات مالية وتشغيلية مبنية على سجلات المتجر.' },
  data: { title: 'البيانات والنسخ', description: 'استيراد وتصدير Excel وPDF وقاعدة البيانات.' },
  settings: { title: 'الإعدادات', description: 'إعدادات المتجر والتكاملات والصلاحيات.' },
}

export const orderStatusLabels: Record<OrderStatus, string> = {
  new: 'جديد',
  preparing: 'قيد التجهيز',
  ready: 'جاهز',
  out_for_delivery: 'قيد التوصيل',
  delivered: 'تم التسليم',
  cancelled: 'ملغي',
}

export const orderStatusTones: Record<OrderStatus, string> = {
  new: 'preparing',
  preparing: 'preparing',
  ready: 'paid',
  out_for_delivery: 'shipping',
  delivered: 'delivered',
  cancelled: 'paid',
}

export const orderFilters: { label: string; status: OrderStatus | '' }[] = [
  { label: 'الكل', status: '' },
  { label: 'جديد', status: 'new' },
  { label: 'قيد التجهيز', status: 'preparing' },
  { label: 'قيد التوصيل', status: 'out_for_delivery' },
  { label: 'تم التسليم', status: 'delivered' },
]

export const nextOrderStatuses: Record<OrderStatus, OrderStatus[]> = {
  new: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['out_for_delivery', 'cancelled'],
  out_for_delivery: ['delivered'],
  delivered: [],
  cancelled: [],
}

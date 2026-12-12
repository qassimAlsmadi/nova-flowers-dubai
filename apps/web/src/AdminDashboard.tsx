import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import './AdminDashboard.css'

type ViewKey = 'overview' | 'orders' | 'products' | 'inventory' | 'customers' | 'delivery' | 'accounting' | 'reports' | 'settings'
type IconName = 'home' | 'orders' | 'products' | 'inventory' | 'customers' | 'delivery' | 'accounting' | 'reports' | 'settings' | 'search' | 'bell' | 'chevron' | 'trend' | 'bag' | 'clock' | 'warning' | 'arrow' | 'close' | 'calendar' | 'download' | 'link' | 'check'

const navigation: { key: ViewKey; label: string; icon: IconName }[] = [
  { key: 'overview', label: 'نظرة عامة', icon: 'home' },
  { key: 'orders', label: 'الطلبات', icon: 'orders' },
  { key: 'products', label: 'المنتجات', icon: 'products' },
  { key: 'inventory', label: 'المخزون', icon: 'inventory' },
  { key: 'customers', label: 'العملاء', icon: 'customers' },
  { key: 'delivery', label: 'التوصيل', icon: 'delivery' },
  { key: 'accounting', label: 'المحاسبة', icon: 'accounting' },
  { key: 'reports', label: 'التقارير', icon: 'reports' },
  { key: 'settings', label: 'الإعدادات', icon: 'settings' },
]

interface AdminProduct {
  id: string
  sku: string
  name: string
  category: string
  priceCents: number
  image: string
  active: boolean
  quantity: number
  lowStockThreshold: number
}

interface AdminOrder {
  id: string
  orderNumber: string
  customer: string
  phone: string
  items: { productId: string; sku: string; name: string; quantity: number; unitPriceCents: number }[]
  totalCents: number
  status: string
  paymentStatus: string
  deliveryStatus: string
  createdAt: string
}

interface AdminInquiry {
  id: string
  topic: string
  message: string
  status: 'new' | 'in_progress' | 'resolved' | 'closed'
  created_at: string
  customer_name: string
  customer_phone: string
}

interface DashboardData {
  salesTodayCents: number
  ordersToday: number
  saleOrdersToday: number
  newOrdersToday: number
  ordersLast7Days: { status: string; count: number }[]
  lowStockCount: number
  outOfStockCount: number
  recentOrders: AdminOrder[]
  dailySales: { label: string; sales_cents: number; orders_count: number }[]
  topProducts: { name: string; quantity: number; revenue_cents: number }[]
}

const apiBase = import.meta.env.VITE_API_BASE_URL ?? ''

async function apiRequest<T>(path: string, init: RequestInit = {}, csrfToken?: string): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body) headers.set('Content-Type', 'application/json')
  if (csrfToken) headers.set('X-CSRF-Token', csrfToken)
  const response = await fetch(`${apiBase}${path}`, { ...init, headers, credentials: 'include' })
  const contentType = response.headers.get('content-type') ?? ''
  if (!contentType.includes('application/json')) {
    throw new Error('استجابة خادم API غير صالحة. تحقق من عنوان الخدمة وإعداد النشر.')
  }
  const payload = await response.json() as T & { error?: { message?: string } }
  if (!response.ok) throw new Error(payload.error?.message ?? 'تعذر إكمال الطلب.')
  return payload
}

function useAdminResource<T>(path: string, refreshKey = 0, enabled = true) {
  const [result, setResult] = useState<{ key: string; data?: T; error?: string } | null>(null)
  const key = `${path}:${refreshKey}`
  useEffect(() => {
    let active = true
    if (!enabled) return () => { active = false }
    apiRequest<T>(path).then((value) => {
      if (active) setResult({ key, data: value })
    }).catch((requestError: unknown) => {
      if (active) setResult({ key, error: requestError instanceof Error ? requestError.message : 'تعذر تحميل البيانات.' })
    })
    return () => { active = false }
  }, [path, key, enabled])
  const current = result?.key === key ? result : null
  return { data: current?.data ?? null, loading: enabled && !current, error: current?.error ?? '' }
}

const sectionTitles: Record<ViewKey, { title: string; description: string }> = {
  overview: { title: 'نظرة عامة', description: 'ملخص سريع لأداء المتجر وحركة اليوم.' },
  orders: { title: 'الطلبات', description: 'متابعة الطلبات وحالات تجهيزها وتوصيلها.' },
  products: { title: 'المنتجات', description: 'إدارة كتالوج منتجات المتجر وأسعاره.' },
  inventory: { title: 'المخزون', description: 'مستويات المخزون وحركات التسوية المسجلة.' },
  customers: { title: 'العملاء', description: 'سجل العملاء وطلبات الاستفسار.' },
  delivery: { title: 'التوصيل', description: 'خدمات التوصيل ومتابعة الشحنات.' },
  accounting: { title: 'المحاسبة', description: 'حالة الربط المحاسبي وخطوات التكامل المقترحة.' },
  reports: { title: 'التقارير', description: 'مؤشرات مالية وتشغيلية مبنية على سجلات المتجر.' },
  settings: { title: 'الإعدادات', description: 'إعدادات المتجر والتكاملات والصلاحيات.' },
}

function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, ReactNode> = {
    home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" /></>,
    orders: <><rect x="4" y="4" width="16" height="17" rx="2" /><path d="M8 4V2h8v2M8 10h8M8 14h6" /></>,
    products: <><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" /><path d="m4.5 7.7 7.5 4.4 7.5-4.4M12 12v9" /></>,
    inventory: <><path d="M3 7h18v14H3zM2 3h20v4H2zM10 11h4" /><path d="M12 11v4" /></>,
    customers: <><circle cx="9" cy="8" r="3" /><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5.5a3 3 0 0 1 0 5.8M18 14a5 5 0 0 1 3 4.5V20" /></>,
    delivery: <><path d="M3 6h11v12H3zM14 10h4l3 3v5h-7z" /><circle cx="7.5" cy="19" r="1.5" /><circle cx="17.5" cy="19" r="1.5" /></>,
    accounting: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 7h8M8 11h2M14 11h2M8 15h2M14 15h2M8 18h8" /></>,
    reports: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.8-.6a8 8 0 0 1-1.5.9l-.3 1.9h-2.8l-.3-1.9a8 8 0 0 1-1.5-.9l-1.8.6-1.4-2.4L7.5 15a8 8 0 0 1 0-1.8L6.1 12l1.4-2.4 1.8.6a8 8 0 0 1 1.5-.9l.3-1.9h2.8l.3 1.9a8 8 0 0 1 1.5.9l1.8-.6 1.4 2.4-1.4 1.2a8 8 0 0 1-.1 1.8Z" /></>,
    search: <><circle cx="10.8" cy="10.8" r="6.3" /><path d="m16 16 4.5 4.5" /></>,
    bell: <><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></>,
    chevron: <path d="m9 18 6-6-6-6" />,
    trend: <><path d="m3 17 6-6 4 4 8-9" /><path d="M15 6h6v6" /></>,
    bag: <><path d="M5 8h14l1 13H4L5 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    warning: <><path d="m12 3 10 18H2L12 3Z" /><path d="M12 9v5M12 17h.01" /></>,
    arrow: <><path d="M7 17 17 7M7 7h10v10" /></>,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    download: <><path d="M12 3v12M7 10l5 5 5-5M4 20h16" /></>,
    link: <><path d="M10 13a5 5 0 0 0 7.1 0l2-2a5 5 0 0 0-7.1-7.1l-1.1 1.1" /><path d="M14 11a5 5 0 0 0-7.1 0l-2 2a5 5 0 0 0 7.1 7.1l1.1-1.1" /></>,
    check: <path d="m5 12 4 4L19 6" />,
  }

  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

function formatAED(value: number) {
  return new Intl.NumberFormat('ar-AE', { style: 'currency', currency: 'AED', maximumFractionDigits: 0 }).format(value)
}

function formatCents(value: number) {
  return formatAED(value / 100)
}

const orderStatusLabels: Record<string, string> = {
  new: 'جديد',
  preparing: 'قيد التجهيز',
  ready: 'جاهز',
  out_for_delivery: 'قيد التوصيل',
  delivered: 'تم التسليم',
  cancelled: 'ملغي',
}

function SalesChart({ points }: { points: { label: string; sales_cents: number; orders_count: number }[] }) {
  const values = points.map((point) => point.sales_cents / 100)
  const max = Math.max(100, ...values)
  const width = 620
  const height = 150
  const left = 8
  const top = 8
  const step = points.length > 1 ? (width - left * 2) / (points.length - 1) : 0
  const coordinates = values.map((value, index) => ({
    x: left + step * index,
    y: top + height - (value / max) * (height - top),
  }))
  const line = coordinates.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ')
  const area = coordinates.length ? `${line} L ${coordinates[coordinates.length - 1].x} ${height + top} L ${coordinates[0].x} ${height + top} Z` : ''
  return <div className="sales-chart" aria-label="مخطط مبيعات آخر 7 أيام">
    <div className="chart-y-labels"><span>{Math.round(max)} د.إ</span><span>{Math.round(max / 2)} د.إ</span><span>0</span></div>
    <svg viewBox={`0 0 ${width} ${height + top * 2}`} preserveAspectRatio="none" role="img">
      <defs><linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#ad6a7d" stopOpacity=".22" /><stop offset="100%" stopColor="#ad6a7d" stopOpacity=".02" /></linearGradient></defs>
      {[36, 84, 132].map((y) => <line className="chart-gridline" key={y} x1="0" x2={width} y1={y} y2={y} />)}
      {area && <path className="chart-area" d={area} />}
      {line && <path className="chart-line" d={line} />}
      {coordinates.map((point, index) => <g key={`${points[index]?.label}-${index}`}><circle className="chart-dot" cx={point.x} cy={point.y} r="4" /><title>{points[index]?.label}: {formatAED(points[index]?.sales_cents / 100)} · {points[index]?.orders_count} طلبات</title></g>)}
    </svg>
    <div className="chart-x-labels">{points.map((point, index) => <span key={`${point.label}-${index}`}>{point.label}</span>)}</div>
  </div>
}

function Overview({ setView, refreshKey }: { setView: (view: ViewKey) => void; refreshKey: number }) {
  const dashboard = useAdminResource<DashboardData>('/api/v1/admin/dashboard', refreshKey)
  const inventory = useAdminResource<{ inventory: AdminProduct[] }>('/api/v1/admin/inventory', refreshKey)
  const orders = dashboard.data?.recentOrders ?? []
  const stock = inventory.data?.inventory ?? []
  const newOrders = dashboard.data?.newOrdersToday ?? 0
  const sales = dashboard.data?.salesTodayCents ?? 0
  const orderCount = dashboard.data?.ordersToday ?? 0
  const metrics = [
    { label: 'مبيعات اليوم', value: formatCents(sales), change: 'طلبات غير ملغاة', icon: 'bag' as const, tone: 'rose' },
    { label: 'طلبات اليوم', value: String(orderCount), change: `${newOrders} جديدة`, icon: 'orders' as const, tone: 'green' },
    { label: 'متوسط قيمة الطلب', value: formatCents(dashboard.data?.saleOrdersToday ? Math.round(sales / dashboard.data.saleOrdersToday) : 0), change: 'هذا اليوم، دون الملغي', icon: 'trend' as const, tone: 'sand' },
    { label: 'منتجات منخفضة', value: String(dashboard.data?.lowStockCount ?? 0), change: `${dashboard.data?.outOfStockCount ?? 0} نفدت`, icon: 'warning' as const, tone: 'amber' },
  ]

  return (
    <>
      <div className="admin-welcome">
        <div><p className="admin-eyebrow">لوحة التحكم · متجر نوفا</p><h2>أهلاً بك، محمد <span>✿</span></h2><p>إليك ملخص حركة نوفا اليوم.</p></div>
        <button className="admin-button admin-button-outline" type="button" onClick={() => setView('reports')}><Icon name="calendar" size={17} /> آخر 7 أيام</button>
      </div>
      <div className="admin-metrics">
        {metrics.map((metric) => <article className="admin-metric" key={metric.label}>
          <div className={`metric-icon ${metric.tone}`}><Icon name={metric.icon} /></div>
          <span className="metric-label">{metric.label}</span>
          <div className="metric-value">{metric.value}</div>
          <span className={`metric-change ${metric.tone === 'amber' ? 'muted' : ''}`}>{metric.tone !== 'amber' && <Icon name="trend" size={14} />}{metric.change}</span>
        </article>)}
      </div>
      <div className="admin-overview-grid">
        <section className="admin-panel sales-panel">
          <div className="panel-heading"><div><h3>مبيعات اليوم</h3><p>مجموع الطلبات غير الملغاة</p></div><strong>{formatCents(sales)}</strong></div>
          <SalesChart points={dashboard.data?.dailySales ?? []} />
          {(dashboard.loading || dashboard.error) && <p className="resource-message">{dashboard.loading ? 'جارٍ تحميل المؤشرات…' : dashboard.error}</p>}
        </section>
        <section className="admin-panel tasks-panel">
          <div className="panel-heading"><div><h3>تحتاج انتباهك</h3><p>متابعة سريعة للمتجر</p></div><span className="task-count">3</span></div>
          <button type="button" className="task-row" onClick={() => setView('orders')}><span className="task-icon rose"><Icon name="orders" size={18} /></span><span><strong>{newOrders} طلبات جديدة</strong><small>بانتظار بدء التجهيز</small></span><Icon name="chevron" size={17} /></button>
          <button type="button" className="task-row" onClick={() => setView('inventory')}><span className="task-icon amber"><Icon name="warning" size={18} /></span><span><strong>{dashboard.data?.lowStockCount ?? 0} منتجات منخفضة</strong><small>{dashboard.data?.outOfStockCount ?? 0} نفدت من المخزون</small></span><Icon name="chevron" size={17} /></button>
          <button type="button" className="task-row" onClick={() => setView('accounting')}><span className="task-icon green"><Icon name="accounting" size={18} /></span><span><strong>المحاسبة غير مرتبطة</strong><small>جهّز الربط عند اختيار النظام</small></span><Icon name="chevron" size={17} /></button>
        </section>
        <section className="admin-panel recent-orders">
          <div className="panel-heading"><div><h3>أحدث الطلبات</h3><p>آخر الطلبات الواردة للمتجر</p></div><button className="admin-text-button" type="button" onClick={() => setView('orders')}>عرض الكل <Icon name="chevron" size={15} /></button></div>
          {dashboard.error ? <p className="resource-message">{dashboard.error}</p> : <OrderTable orders={orders} limit={4} />}
        </section>
        <section className="admin-panel inventory-panel">
          <div className="panel-heading"><div><h3>تنبيهات المخزون</h3><p>تابع المنتجات قبل نفادها</p></div><button className="admin-text-button" type="button" onClick={() => setView('inventory')}>إدارة المخزون <Icon name="chevron" size={15} /></button></div>
          {inventory.error ? <p className="resource-message">{inventory.error}</p> : <StockList products={stock.filter((item) => item.quantity <= item.lowStockThreshold).slice(0, 5)} />}
        </section>
      </div>
      <div className="accounting-promo">
        <div className="accounting-promo-icon"><Icon name="accounting" size={23} /></div>
        <div><strong>اربط حسابات متجرك بالمحاسبة</strong><p>جهّز مزامنة المبيعات والرسوم والمرتجعات بعد تحديد برنامج المحاسبة.</p></div>
        <button className="admin-button admin-button-dark" type="button" onClick={() => setView('accounting')}>استكشف الربط <Icon name="arrow" size={16} /></button>
      </div>
      {dashboard.data?.topProducts?.length ? <section className="admin-panel top-products-panel"><div className="panel-heading"><div><h3>توصيات وفرص المبيعات</h3><p>الأصناف الأعلى إيراداً خلال 7 أيام</p></div><button className="admin-text-button" type="button" onClick={() => setView('reports')}>عرض التقرير <Icon name="chevron" size={15} /></button></div><div className="top-products">{dashboard.data.topProducts.slice(0, 4).map((product, index) => <div className="top-product-row" key={product.name}><span>{String(index + 1).padStart(2, '0')}</span><div><strong>{product.name}</strong><small>{product.quantity} قطعة مباعة</small></div><strong>{formatCents(product.revenue_cents)}</strong></div>)}</div></section> : null}
    </>
  )
}

function OrderTable({ orders, limit }: { orders: AdminOrder[]; limit?: number }) {
  return <div className="table-scroll"><table className="admin-table"><thead><tr><th>رقم الطلب</th><th>العميل</th><th>المنتجات</th><th>التاريخ</th><th>الإجمالي</th><th>الحالة</th></tr></thead><tbody>
    {orders.slice(0, limit).map((order) => <tr key={order.id}><td className="order-number">{order.orderNumber}</td><td>{order.customer}</td><td>{order.items.map((item) => item.name).join('، ')}</td><td className="table-muted">{new Intl.DateTimeFormat('ar-AE', { dateStyle: 'short' }).format(new Date(order.createdAt))}</td><td>{formatCents(order.totalCents)}</td><td><span className={`order-status ${order.status === 'new' ? 'preparing' : order.status === 'out_for_delivery' ? 'shipping' : order.status === 'delivered' ? 'delivered' : 'paid'}`}>{orderStatusLabels[order.status] ?? order.status}</span></td></tr>)}
  </tbody></table>{orders.length === 0 && <p className="empty-table">لا توجد طلبات بعد.</p>}</div>
}

function StockList({ products }: { products: AdminProduct[] }) {
  return <div className="stock-list">{products.map((item) => <div className="stock-row" key={item.sku}><span className={`stock-dot ${item.quantity === 0 ? 'out' : ''}`} /><div className="stock-name"><strong>{item.name}</strong><small>{item.sku}</small></div><div className="stock-level"><strong>{item.quantity} <small>متبقي</small></strong><span><i style={{ width: `${Math.min(100, (item.quantity / Math.max(1, item.lowStockThreshold)) * 100)}%` }} /></span></div><span className={`stock-state ${item.quantity === 0 ? 'out' : ''}`}>{item.quantity === 0 ? 'نفد المخزون' : 'مخزون منخفض'}</span></div>)}</div>
}

function DataPage({ view, setView, csrfToken, refreshKey, onMutated, initialSearch }: {
  view: ViewKey
  setView: (view: ViewKey) => void
  csrfToken: string
  refreshKey: number
  onMutated: () => void
  initialSearch: string
}) {
  const [query, setQuery] = useState(initialSearch)
  const [filter, setFilter] = useState('الكل')
  const [notice, setNotice] = useState('')
  const [pendingId, setPendingId] = useState('')
  const [productFormOpen, setProductFormOpen] = useState(false)
  const [formError, setFormError] = useState('')
  const statusFilter: Record<string, string> = { 'جديد': 'new', 'قيد التجهيز': 'preparing', 'قيد التوصيل': 'out_for_delivery', 'تم التسليم': 'delivered' }
  const orderPath = `/api/v1/admin/orders?status=${encodeURIComponent(statusFilter[filter] ?? '')}&q=${encodeURIComponent(query)}`
  const ordersResource = useAdminResource<{ orders: AdminOrder[] }>(orderPath, refreshKey, view === 'orders')
  const inventoryResource = useAdminResource<{ inventory: AdminProduct[] }>('/api/v1/admin/inventory', refreshKey, view === 'inventory')
  const productsResource = useAdminResource<{ products: AdminProduct[] }>('/api/v1/admin/products', refreshKey, view === 'products')
  const customersResource = useAdminResource<{ customers: { id: string; name: string; phone: string; order_count: number }[] }>('/api/v1/admin/customers', refreshKey, view === 'customers')
  const inquiriesResource = useAdminResource<{ inquiries: AdminInquiry[] }>('/api/v1/admin/inquiries', refreshKey, view === 'customers')
  const reportsResource = useAdminResource<{ orders_count: number; gross_sales_cents: number; paid_sales_cents: number; customer_count: number; cancelled_count: number; average_order_cents: number; daily: { label: string; sales_cents: number; orders_count: number }[]; statusCounts: { status: string; count: number }[]; topProducts: { name: string; quantity: number; revenue_cents: number }[] }>('/api/v1/admin/reports', refreshKey, view === 'reports')
  const settingsResource = useAdminResource<{ settings: Record<string, unknown>; providers: { payments: { id: string; name: string; methods: string[] }[]; delivery: { id: string; name: string; scope: string }[]; accounting: { id: string; name: string }[] } }>('/api/v1/admin/settings', refreshKey, view === 'delivery' || view === 'accounting' || view === 'settings')
  const mutate = async (path: string, method: 'POST' | 'PATCH', body: unknown): Promise<boolean> => {
    setNotice('')
    setFormError('')
    try {
      await apiRequest(path, { method, body: JSON.stringify(body) }, csrfToken)
      setNotice('تم حفظ التغيير.')
      onMutated()
      return true
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'تعذر حفظ التغيير.')
      return false
    }
  }

  if (view === 'orders') return <section className="admin-panel data-panel">
    <div className="data-toolbar"><div className="filter-tabs">{['الكل', 'جديد', 'قيد التجهيز', 'قيد التوصيل', 'تم التسليم'].map((value) => <button key={value} className={filter === value ? 'active' : ''} type="button" onClick={() => setFilter(value)}>{value}</button>)}</div><label className="table-search"><Icon name="search" size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ابحث برقم الطلب أو العميل" /></label></div>
    {formError && <p className="form-feedback error" role="alert">{formError}</p>}{notice && <p className="form-feedback success" role="status">{notice}</p>}
    {ordersResource.error ? <p className="resource-message">{ordersResource.error}</p> : ordersResource.loading ? <p className="resource-message">جارٍ تحميل الطلبات…</p> : <div className="table-scroll"><table className="admin-table"><thead><tr><th>رقم الطلب</th><th>العميل</th><th>المنتجات</th><th>التاريخ</th><th>الإجمالي</th><th>الدفع</th><th>الحالة</th><th>تحديث</th></tr></thead><tbody>{ordersResource.data?.orders.map((order) => <tr key={order.id}><td className="order-number">{order.orderNumber}</td><td>{order.customer}<small className="table-subtext">{order.phone}</small></td><td>{order.items.map((item) => `${item.name} × ${item.quantity}`).join('، ')}</td><td className="table-muted">{new Intl.DateTimeFormat('ar-AE', { dateStyle: 'short' }).format(new Date(order.createdAt))}</td><td>{formatCents(order.totalCents)}</td><td><span className="order-status preparing">{order.paymentStatus === 'not_configured' ? 'غير مربوط' : order.paymentStatus}</span></td><td><span className={`order-status ${order.status === 'new' ? 'preparing' : order.status === 'out_for_delivery' ? 'shipping' : order.status === 'delivered' ? 'delivered' : 'paid'}`}>{orderStatusLabels[order.status] ?? order.status}</span></td><td>{order.status !== 'delivered' && order.status !== 'cancelled' && <select aria-label={`تحديث حالة ${order.orderNumber}`} value="" disabled={pendingId === order.id} onChange={(event) => { setPendingId(order.id); void mutate(`/api/v1/admin/orders/${order.id}`, 'PATCH', { status: event.target.value }).finally(() => setPendingId('')) }}><option value="" disabled>تغيير</option>{(order.status === 'new' ? ['preparing', 'cancelled'] : order.status === 'preparing' ? ['ready', 'cancelled'] : order.status === 'ready' ? ['out_for_delivery', 'cancelled'] : ['delivered']).map((status) => <option value={status} key={status}>{orderStatusLabels[status]}</option>)}</select>}</td></tr>)}</tbody></table>{ordersResource.data?.orders.length === 0 && <p className="empty-table">لا توجد طلبات تطابق البحث.</p>}</div>}
  </section>

  if (view === 'inventory') return <div className="admin-panel data-panel"><div className="data-panel-head"><div><h3>مستويات المخزون</h3><p>تُسجّل كل تسوية مع السبب والمستخدم في سجل الحركات.</p></div><span className="demo-pill">بيانات المتجر</span></div>{formError && <p className="form-feedback error" role="alert">{formError}</p>}{notice && <p className="form-feedback success" role="status">{notice}</p>}{inventoryResource.error ? <p className="resource-message">{inventoryResource.error}</p> : inventoryResource.loading ? <p className="resource-message">جارٍ تحميل المخزون…</p> : <div className="stock-list">{inventoryResource.data?.inventory.map((item) => <form className="stock-row inventory-edit-row" key={item.id} onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); void mutate(`/api/v1/admin/inventory/${item.id}/adjust`, 'POST', { delta: Number(data.get('delta')), reason: data.get('reason') }) }}><span className={`stock-dot ${item.quantity === 0 ? 'out' : ''}`} /><div className="stock-name"><strong>{item.name}</strong><small>{item.sku} · حد التنبيه {item.lowStockThreshold}</small></div><strong>{item.quantity} متبقي</strong><input name="delta" aria-label={`تغيير كمية ${item.name}`} type="number" step="1" defaultValue="1" /><input name="reason" aria-label={`سبب تعديل ${item.name}`} required maxLength={200} placeholder="سبب التعديل" /><button className="admin-button admin-button-outline" type="submit">تسوية</button></form>)}</div>}<div className="inventory-note"><Icon name="warning" size={18} /><span>الطلب الجديد لا يخصم المخزون؛ يُحجز عند بدء التجهيز، ويُعاد عند الإلغاء وفقاً لسجل الحركات.</span></div></div>

  if (view === 'accounting') return <div className="accounting-page">
    <section className="accounting-status-panel"><div className="accounting-icon-large"><Icon name="accounting" size={28} /></div><div className="accounting-status-copy"><span className="connection-status"><i /> غير مرتبط</span><h3>ربط المحاسبة بخطوات آمنة</h3><p>لا يوجد برنامج محاسبة محدد أو حساب تاجر متصل حالياً. هذه الشاشة تعرض مسار الربط المقترح فقط.</p></div><button className="admin-button admin-button-outline" type="button" onClick={() => setView('settings')}>إعداد التكامل <Icon name="chevron" size={16} /></button></section>
    {settingsResource.loading ? <p className="resource-message">جارٍ تحميل أنظمة المحاسبة…</p> : <div className="provider-grid">{settingsResource.data?.providers.accounting.map((provider) => <article className="provider-card" key={provider.id}><span className="provider-logo">{provider.name.slice(0, 1)}</span><div><strong>{provider.name}</strong><p>ربط المبيعات والضريبة والرسوم والمرتجعات</p></div><button type="button" className="admin-button admin-button-outline" onClick={() => void mutate('/api/v1/admin/settings', 'PATCH', { key: 'accounting', value: { provider: provider.id, name: provider.name, status: 'pending_credentials' } })}>اختيار النظام</button></article>)}</div>}
    <div className="accounting-steps">{[
      ['01', 'اختيار النظام', 'تحديد البرنامج المحاسبي وطريقة الربط المناسبة.'],
      ['02', 'مطابقة الحسابات', 'ربط المبيعات والضريبة والرسوم والتوصيل والمرتجعات ببنودها.'],
      ['03', 'اختبار المزامنة', 'مراجعة قيد تجريبي ومنع تكرار القيود قبل التشغيل.'],
    ].map(([number, heading, detail]) => <article className="accounting-step" key={number}><span>{number}</span><div><h4>{heading}</h4><p>{detail}</p></div></article>)}</div>
    <div className="secure-note"><Icon name="check" size={18} /><span>مفاتيح الربط تحفظ على الخادم فقط عند تنفيذ التكامل، ولا توضع في واجهة المتصفح أو GitHub.</span></div>
  </div>

  if (view === 'products') return <div className="admin-panel data-panel"><div className="data-panel-head"><div><h3>كتالوج المنتجات</h3><p>الأسعار بوحدة الفلس (1 درهم = 100 فلس).</p></div><button className="admin-button admin-button-dark" type="button" onClick={() => setProductFormOpen((open) => !open)}>{productFormOpen ? 'إغلاق النموذج' : 'إضافة منتج'}</button></div>{formError && <p className="form-feedback error" role="alert">{formError}</p>}{notice && <p className="form-feedback success" role="status">{notice}</p>}{productFormOpen && <form className="product-create-form" onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); void mutate('/api/v1/admin/products', 'POST', { sku: form.get('sku'), name: form.get('name'), category: form.get('category'), priceCents: Math.round(Number(form.get('price')) * 100), quantity: Number(form.get('quantity')), lowStockThreshold: Number(form.get('threshold')), image: '' }).then((saved) => { if (saved) setProductFormOpen(false) }) }}><label>رمز SKU<input name="sku" required maxLength={40} /></label><label>اسم المنتج<input name="name" required maxLength={120} /></label><label>التصنيف<input name="category" required maxLength={80} /></label><label>السعر (درهم)<input name="price" type="number" min="0" step="0.01" required /></label><label>الكمية<input name="quantity" type="number" min="0" step="1" defaultValue="0" required /></label><label>حد التنبيه<input name="threshold" type="number" min="0" step="1" defaultValue="5" required /></label><button className="admin-button admin-button-dark" type="submit">حفظ المنتج</button></form>}{productsResource.error ? <p className="resource-message">{productsResource.error}</p> : productsResource.loading ? <p className="resource-message">جارٍ تحميل المنتجات…</p> : <div className="products-preview">{productsResource.data?.products.map((product) => <article className="product-preview-row" key={product.id}><span className="product-swatch"><span>✿</span></span><div className="stock-name"><strong>{product.name}</strong><small>{product.sku} · {product.category}</small></div><strong>{formatCents(product.priceCents)}</strong><span className={`order-status ${product.active ? 'delivered' : 'preparing'}`}>{product.active ? 'نشط' : 'مخفي'}</span><button type="button" className="admin-button admin-button-outline" onClick={() => void mutate(`/api/v1/admin/products/${product.id}`, 'PATCH', { active: !product.active })}>{product.active ? 'إخفاء' : 'تفعيل'}</button></article>)}</div>}</div>

  if (view === 'customers') return <div className="crm-stack"><div className="admin-panel data-panel"><div className="data-panel-head"><div><h3>العملاء</h3><p>بيانات أساسية لازمة للطلبات؛ لا توجد أدوات تسويق أو تصدير جماعي.</p></div><span className="demo-pill">بيانات المتجر</span></div>{customersResource.error ? <p className="resource-message">{customersResource.error}</p> : customersResource.loading ? <p className="resource-message">جارٍ تحميل العملاء…</p> : <><div className="customer-metrics"><article><span>إجمالي العملاء</span><strong>{customersResource.data?.customers.length ?? 0}</strong></article><article><span>طلبات مسجلة</span><strong>{customersResource.data?.customers.reduce((sum, item) => sum + item.order_count, 0) ?? 0}</strong></article><article><span>موافقة الخصوصية</span><strong>مسجلة</strong></article></div><div className="customer-list">{customersResource.data?.customers.map((customer) => <div className="customer-row" key={customer.id}><span className="customer-avatar">{customer.name.charAt(0)}</span><strong>{customer.name}</strong><span>{customer.order_count} طلب</span><span className="table-muted" dir="ltr">{customer.phone}</span></div>)}</div></>}</div><div className="admin-panel data-panel"><div className="data-panel-head"><div><h3>استفسارات العملاء</h3><p>البيانات الشخصية متاحة لموظفي الإدارة المصرح لهم فقط.</p></div></div>{inquiriesResource.error ? <p className="resource-message">{inquiriesResource.error}</p> : inquiriesResource.loading ? <p className="resource-message">جارٍ تحميل الاستفسارات…</p> : inquiriesResource.data?.inquiries.length ? <div className="inquiry-list">{inquiriesResource.data.inquiries.map((inquiry) => <article className="inquiry-row" key={inquiry.id}><div><strong>{inquiry.customer_name} · {inquiry.topic}</strong><small dir="ltr">{inquiry.customer_phone}</small><p>{inquiry.message}</p></div><select aria-label={`حالة استفسار ${inquiry.customer_name}`} value={inquiry.status} onChange={(event) => void mutate(`/api/v1/admin/inquiries/${inquiry.id}`, 'PATCH', { status: event.target.value })}><option value="new">جديد</option><option value="in_progress">قيد المتابعة</option><option value="resolved">تم الحل</option><option value="closed">مغلق</option></select></article>)}</div> : <p className="empty-table">لا توجد استفسارات مسجلة.</p>}</div></div>

  if (view === 'delivery') return <div className="commerce-page">
    <section className="admin-panel data-panel"><div className="data-panel-head"><div><h3>مزودو التوصيل في الإمارات</h3><p>اختر المزود واحفظ التفضيل؛ لا تُرسل شحنات حتى تفعيل حساب مزود فعلي.</p></div><span className="connection-status"><i /> غير مربوط</span></div>
      {settingsResource.loading ? <p className="resource-message">جارٍ تحميل خيارات التوصيل…</p> : <div className="provider-grid">{settingsResource.data?.providers.delivery.map((provider) => <article className="provider-card" key={provider.id}><span className="provider-logo">{provider.name.slice(0, 1)}</span><div><strong>{provider.name}</strong><p>{provider.scope}</p></div><button type="button" className="admin-button admin-button-outline" onClick={() => void mutate('/api/v1/admin/settings', 'PATCH', { key: 'delivery', value: { provider: provider.id, name: provider.name, status: 'pending_credentials' } })}>اختيار المزود</button></article>)}</div>}
      <div className="delivery-options">{[['توصيل اليوم نفسه', 'يفعّل بعد التحقق من تغطية الرمز البريدي والسعة المتاحة.'], ['توصيل اليوم التالي', 'يجب تحديد مدينة الاستلام والتسليم وتكلفة المزود.'], ['موعد يختاره العميل', 'يتطلب مزامنة الفترات المتاحة قبل الدفع النهائي.']].map(([heading, detail]) => <article key={heading}><span className="delivery-icon"><Icon name="delivery" /></span><div><strong>{heading}</strong><p>{detail}</p></div></article>)}</div>
    </section>
  </div>

  if (view === 'reports') return <div className="reports-page">
    {reportsResource.error ? <p className="resource-message">{reportsResource.error}</p> : reportsResource.loading ? <p className="resource-message">جارٍ تحميل التقارير…</p> : <>
      <div className="reports-grid">{[
        ['إجمالي المبيعات غير الملغاة', formatCents(reportsResource.data?.gross_sales_cents ?? 0), 'آخر 7 أيام'],
        ['المبالغ المسجلة كمدفوعة', formatCents(reportsResource.data?.paid_sales_cents ?? 0), 'حسب حالة الطلب'],
        ['متوسط قيمة الطلب', formatCents(reportsResource.data?.average_order_cents ?? 0), 'غير الملغاة'],
        ['العملاء الفريدون', String(reportsResource.data?.customer_count ?? 0), 'للطلبات ضمن الفترة'],
      ].map(([heading, value, caption]) => <article className="admin-panel report-card" key={heading}><span>{heading}</span><strong>{value}</strong><p>{caption}</p></article>)}</div>
      <div className="analytics-grid">
        <section className="admin-panel report-chart-panel"><div className="panel-heading"><div><h3>اتجاه المبيعات</h3><p>مبيعات آخر 7 أيام بالدرهم الإماراتي</p></div><span className="report-badge">7 أيام</span></div><SalesChart points={reportsResource.data?.daily ?? []} /></section>
        <section className="admin-panel report-chart-panel"><div className="panel-heading"><div><h3>المنتجات الأعلى إيراداً</h3><p>حسب الطلبات غير الملغاة</p></div></div><div className="top-products">{reportsResource.data?.topProducts.map((product, index) => { const max = reportsResource.data?.topProducts[0]?.revenue_cents || 1; return <div className="top-product-row" key={product.name}><span>{String(index + 1).padStart(2, '0')}</span><div><strong>{product.name}</strong><small>{product.quantity} قطعة</small><i><b style={{ width: `${Math.max(6, product.revenue_cents / max * 100)}%` }} /></i></div><strong>{formatCents(product.revenue_cents)}</strong></div> })}{!reportsResource.data?.topProducts.length && <p className="empty-table">لا توجد بيانات منتجات ضمن الفترة.</p>}</div></section>
      </div>
      <section className="admin-panel funnel-panel"><div className="panel-heading"><div><h3>حالة الطلبات</h3><p>توزيع الطلبات خلال 7 أيام</p></div></div><div className="status-funnel">{(reportsResource.data?.statusCounts ?? []).map((item) => <div className="funnel-row" key={item.status}><span>{orderStatusLabels[item.status] ?? item.status}</span><i><b style={{ width: `${Math.max(4, item.count / Math.max(1, reportsResource.data?.orders_count ?? 1) * 100)}%` }} /></i><strong>{item.count}</strong></div>)}</div></section>
      <p className="report-disclaimer"><strong>وضوح التقرير:</strong> هذه مؤشرات تشغيلية وليست قائمة أرباح وخسائر أو تسويات ضريبية. لا تُستخرج التكلفة والربح والضريبة والمرتجعات إلا بعد ربط المحاسبة والدفع.</p>
    </>}
  </div>

  if (view === 'settings') return <div className="settings-page">
    {settingsResource.error ? <p className="resource-message">{settingsResource.error}</p> : settingsResource.loading ? <p className="resource-message">جارٍ تحميل الإعدادات…</p> : <>
      <section className="admin-panel settings-section"><div className="data-panel-head"><div><h3>طرق الدفع الإماراتية</h3><p>احفظ مزوداً مقترحاً عند اكتمال اعتماد حساب التاجر.</p></div><span className="connection-status"><i /> غير مربوط</span></div><div className="provider-grid">{settingsResource.data?.providers.payments.map((provider) => <article className="provider-card" key={provider.id}><span className="provider-logo">{provider.name.slice(0, 1)}</span><div><strong>{provider.name}</strong><p>{provider.methods.join(' · ')}</p></div><button type="button" className="admin-button admin-button-outline" onClick={() => void mutate('/api/v1/admin/settings', 'PATCH', { key: 'payments', value: { provider: provider.id, name: provider.name, status: 'pending_credentials' } })}>اختيار المزود</button></article>)}</div></section>
      <section className="admin-panel settings-section"><div className="data-panel-head"><div><h3>معلومات المتجر والإشعارات</h3><p>سياسات واضحة وبيانات تشغيلية قابلة للمراجعة.</p></div></div><div className="settings-actions">
        <button type="button" className="setting-action" onClick={() => void mutate('/api/v1/admin/settings', 'PATCH', { key: 'notifications', value: { stockAlert: true, orderAlert: true, channels: ['in_app'], status: 'configured' } })}><span className="task-icon rose"><Icon name="bell" size={18} /></span><span><strong>تنبيهات الطلب والمخزون</strong><small>داخل لوحة الإدارة بعد حفظ الإعداد</small></span><Icon name="chevron" size={16} /></button>
        <button type="button" className="setting-action" onClick={() => void mutate('/api/v1/admin/settings', 'PATCH', { key: 'privacy', value: { consentRequired: true, retentionPolicy: 'review_required' } })}><span className="task-icon green"><Icon name="check" size={18} /></span><span><strong>سياسة الموافقة والخصوصية</strong><small>مطلوبة قبل معالجة بيانات العملاء</small></span><Icon name="chevron" size={16} /></button>
        <button type="button" className="setting-action" onClick={() => void mutate('/api/v1/admin/settings', 'PATCH', { key: 'store', value: { name: 'زهور نوفا', currency: 'AED', market: 'Dubai, UAE', status: 'draft' } })}><span className="task-icon amber"><Icon name="products" size={18} /></span><span><strong>بيانات المتجر الأساسية</strong><small>الدرهم الإماراتي والسوق والإعدادات التجارية</small></span><Icon name="chevron" size={16} /></button>
      </div>{notice && <p className="form-feedback success" role="status">{notice}</p>}{formError && <p className="form-feedback error" role="alert">{formError}</p>}</section>
    </>}
  </div>

  return <Overview setView={setView} refreshKey={refreshKey} />
}

function AdminDashboard() {
  const [authState, setAuthState] = useState<'loading' | 'signed_out' | 'signed_in' | 'offline'>('loading')
  const [csrfToken, setCsrfToken] = useState('')
  const [adminEmail, setAdminEmail] = useState('')
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    let active = true
    apiRequest<{ email: string; csrfToken: string }>('/api/v1/admin/session').then((session) => {
      if (!active) return
      setAdminEmail(session.email)
      setCsrfToken(session.csrfToken)
      setAuthState('signed_in')
    }).catch((error: unknown) => {
      if (!active) return
      const message = error instanceof Error ? error.message : ''
      if (message.includes('سجّل الدخول')) setAuthState('signed_out')
      else {
        setAuthError(message || 'تعذر الاتصال بخادم الإدارة.')
        setAuthState('offline')
      }
    })
    return () => { active = false }
  }, [])

  if (authState === 'loading') return <div className="admin-auth-screen" dir="rtl"><div className="admin-auth-card"><span className="admin-brand-mark">ن</span><p>جارٍ التحقق من جلسة الإدارة…</p></div></div>
  if (authState === 'signed_out') return <AdminLogin onSignedIn={(email, token) => { setAdminEmail(email); setCsrfToken(token); setAuthState('signed_in') }} />
  if (authState === 'offline') return <div className="admin-auth-screen" dir="rtl"><div className="admin-auth-card"><span className="admin-brand-mark">ن</span><h1>لوحة الإدارة غير متصلة</h1><p>{authError}</p><p>لا تعرض هذه الصفحة بيانات تجريبية كأنها بيانات المتجر. تحقق من خادم API وإعداداته ثم أعد تحميل الصفحة.</p><button className="admin-button admin-button-dark" type="button" onClick={() => window.location.reload()}>إعادة المحاولة</button></div></div>

  return <AuthenticatedDashboard csrfToken={csrfToken} adminEmail={adminEmail} onLogout={() => { setAuthState('signed_out'); setCsrfToken('') }} />
}

function AdminLogin({ onSignedIn }: { onSignedIn: (email: string, csrfToken: string) => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [totpCode, setTotpCode] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  return <div className="admin-auth-screen" dir="rtl"><form className="admin-auth-card" onSubmit={(event) => {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    void apiRequest<{ email: string; csrfToken: string }>('/api/v1/admin/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, totpCode }),
    }).then((session) => onSignedIn(session.email, session.csrfToken)).catch((reason: unknown) => {
      setError(reason instanceof Error ? reason.message : 'تعذر تسجيل الدخول.')
    }).finally(() => setSubmitting(false))
  }}>
    <span className="admin-brand-mark">ن</span><p className="admin-eyebrow">زهور نوفا · إدارة المتجر</p><h1>تسجيل الدخول</h1><p>استخدم بيانات الإدارة التي أُعدت في إعدادات خادم API.</p>
    <label>البريد الإلكتروني<input type="email" autoComplete="username" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} /></label>
    <label>كلمة المرور<input type="password" autoComplete="current-password" required maxLength={256} value={password} onChange={(event) => setPassword(event.target.value)} /></label>
    <label>رمز المصادقة الثنائية<input type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} required value={totpCode} onChange={(event) => setTotpCode(event.target.value.replace(/\D/g, '').slice(0, 6))} /></label>
    {error && <p className="form-feedback error" role="alert">{error}</p>}
    <button className="admin-button admin-button-dark" type="submit" disabled={submitting}>{submitting ? 'جارٍ التحقق…' : 'دخول آمن'}</button>
    <small>يلزم كلمة المرور ورمز تطبيق المصادقة الثنائية. لا يوجد دخول افتراضي.</small>
  </form></div>
}

function AuthenticatedDashboard({ csrfToken, adminEmail, onLogout }: { csrfToken: string; adminEmail: string; onLogout: () => void }) {
  const [activeView, setActiveView] = useState<ViewKey>('overview')
  const [refreshKey, setRefreshKey] = useState(0)
  const [search, setSearch] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const currentTitle = sectionTitles[activeView]

  return <div className="admin-shell" dir="rtl">
    <aside className={`admin-sidebar ${mobileNavOpen ? 'mobile-open' : ''}`}>
      <a className="admin-brand" href="/" aria-label="العودة إلى متجر نوفا"><span className="admin-brand-mark">ن</span><span><strong>زهور نوفا</strong><small>لوحة إدارة المتجر</small></span></a>
      <div className="sidebar-label">القائمة الرئيسية</div>
      <nav className="admin-nav" aria-label="قائمة لوحة الإدارة">{navigation.map((item) => <button type="button" key={item.key} className={activeView === item.key ? 'active' : ''} onClick={() => { setActiveView(item.key); setMobileNavOpen(false) }}><Icon name={item.icon} size={19} /><span>{item.label}</span></button>)}</nav>
      <div className="sidebar-help"><span className="help-mark">✿</span><strong>مساعدة وإعدادات</strong><p>إدارة الطلبات والمخزون وبيانات العملاء.</p><button type="button" onClick={() => setActiveView('settings')}>إعدادات النظام <Icon name="arrow" size={14} /></button></div>
      <button className="admin-profile" type="button" onClick={() => void apiRequest('/api/v1/admin/logout', { method: 'POST' }, csrfToken).then(onLogout).catch((error: unknown) => setSearch(error instanceof Error ? error.message : 'تعذر تسجيل الخروج.'))}><span className="profile-avatar">{adminEmail.charAt(0).toLocaleUpperCase()}</span><span><strong>{adminEmail}</strong><small>مدير النظام · خروج</small></span><Icon name="chevron" size={16} /></button>
    </aside>
    <div className="admin-main">
      <header className="admin-topbar"><button className="mobile-menu-toggle" type="button" aria-label="فتح القائمة" onClick={() => setMobileNavOpen((open) => !open)}>☰</button><div className="admin-breadcrumb"><span>زهور نوفا</span><Icon name="chevron" size={14} /><strong>{currentTitle.title}</strong></div><div className="topbar-actions"><label className="admin-search"><Icon name="search" size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && search.trim()) { setAppliedSearch(search.trim()); setActiveView('orders'); setMobileNavOpen(false) } }} placeholder="ابحث في الطلبات ثم اضغط Enter" /></label><div className="notification-wrap"><button className="notification-button" type="button" aria-label="الإشعارات" aria-expanded={notificationsOpen} onClick={() => setNotificationsOpen((open) => !open)}><Icon name="bell" size={19} /><i /></button>{notificationsOpen && <div className="notification-popover"><strong>الإشعارات</strong><p><Icon name="warning" size={16} /> التنبيهات الفعلية تظهر في لوحة المخزون والطلبات.</p><p><Icon name="orders" size={16} /> البريد والرسائل النصية غير مفعّلة.</p><small>فعّل قناة الإشعار بعد اختيار المزود.</small></div>}</div><a className="store-preview-link" href="/"><span>معاينة المتجر</span><Icon name="arrow" size={15} /></a></div></header>
      <main className="admin-content"><div className="admin-page-heading"><div><p className="admin-eyebrow">{currentTitle.description}</p><h1>{currentTitle.title}</h1></div><span className="demo-pill"><i /> متصل بقاعدة البيانات</span></div>
        {activeView === 'overview' ? <Overview setView={setActiveView} refreshKey={refreshKey} /> : <DataPage key={`${activeView}:${appliedSearch}`} view={activeView} setView={setActiveView} csrfToken={csrfToken} refreshKey={refreshKey} onMutated={() => setRefreshKey((key) => key + 1)} initialSearch={activeView === 'orders' ? appliedSearch : ''} />}
        <footer className="admin-footer"><span>زهور نوفا · لوحة الإدارة</span><span>الدفع والمحاسبة والتوصيل تعرض غير متصل حتى إعداد مزوديها.</span></footer>
      </main>
    </div>
  </div>
}

export default AdminDashboard

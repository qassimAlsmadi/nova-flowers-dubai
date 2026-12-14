import type { AdminDashboardData, AdminProduct } from '@nova/shared'
import { Icon } from '../components/Icon'
import { OrderTable } from '../components/OrderTable'
import { SalesChart } from '../components/SalesChart'
import { StockList } from '../components/StockList'
import type { ViewKey } from '../constants'
import { useAdminResource } from '../hooks/useAdminResource'
import { formatCents, formatPercent } from '../lib/format'

interface OverviewViewProps {
  onNavigate: (view: ViewKey) => void
  refreshKey: number
}

export function OverviewView({ onNavigate, refreshKey }: OverviewViewProps) {
  const dashboard = useAdminResource<AdminDashboardData>('/api/v1/admin/dashboard', refreshKey)
  const inventory = useAdminResource<{ inventory: AdminProduct[] }>(
    '/api/v1/admin/inventory',
    refreshKey,
  )
  const stock = inventory.data?.inventory ?? []
  const newOrders = dashboard.data?.newOrdersToday ?? 0
  const sales = dashboard.data?.salesTodayCents ?? 0
  const orderCount = dashboard.data?.ordersToday ?? 0
  const lowStockCount = dashboard.data?.lowStockCount ?? 0
  const attentionCount = Number(newOrders > 0) + Number(lowStockCount > 0) + 1
  const metrics = [
    { label: 'مبيعات اليوم', value: formatCents(sales), change: 'طلبات غير ملغاة', icon: 'bag' as const, tone: 'rose' },
    { label: 'طلبات اليوم', value: String(orderCount), change: `${newOrders} جديدة`, icon: 'orders' as const, tone: 'green' },
    { label: 'متوسط قيمة الطلب', value: formatCents(dashboard.data?.saleOrdersToday ? Math.round(sales / dashboard.data.saleOrdersToday) : 0), change: 'هذا اليوم، دون الملغي', icon: 'trend' as const, tone: 'sand' },
    { label: 'منتجات منخفضة', value: String(lowStockCount), change: `${dashboard.data?.outOfStockCount ?? 0} نفدت`, icon: 'warning' as const, tone: 'amber' },
  ]

  return (
    <>
      <div className="admin-welcome">
        <div>
          <p className="admin-eyebrow">لوحة التحكم · متجر نوفا</p>
          <h2>أهلاً بك في لوحة نوفا <span>✿</span></h2>
          <p>إليك ملخص حركة نوفا اليوم.</p>
        </div>
        <button
          className="admin-button admin-button-outline"
          type="button"
          onClick={() => onNavigate('reports')}
        >
          <Icon name="calendar" size={17} /> آخر 7 أيام
        </button>
      </div>

      <div className="admin-metrics">
        {metrics.map((metric) => (
          <article className="admin-metric" key={metric.label}>
            <div className={`metric-icon ${metric.tone}`}><Icon name={metric.icon} /></div>
            <span className="metric-label">{metric.label}</span>
            <div className="metric-value">{metric.value}</div>
            <span className={`metric-change ${metric.tone === 'amber' ? 'muted' : ''}`}>
              {metric.tone !== 'amber' && <Icon name="trend" size={14} />}{metric.change}
            </span>
          </article>
        ))}
      </div>

      <div className="admin-overview-grid">
        <section className="admin-panel sales-panel">
          <div className="panel-heading">
            <div><h3>مبيعات اليوم</h3><p>مجموع الطلبات غير الملغاة</p></div>
            <strong>{formatCents(sales)}</strong>
          </div>
          <SalesChart points={dashboard.data?.dailySales ?? []} />
          {(dashboard.loading || dashboard.error) && (
            <p className="resource-message">
              {dashboard.loading ? 'جارٍ تحميل المؤشرات…' : dashboard.error}
            </p>
          )}
        </section>

        <section className="admin-panel tasks-panel">
          <div className="panel-heading">
            <div><h3>تحتاج انتباهك</h3><p>متابعة سريعة للمتجر</p></div>
            <span className="task-count">{attentionCount}</span>
          </div>
          <button type="button" className="task-row" onClick={() => onNavigate('orders')}>
            <span className="task-icon rose"><Icon name="orders" size={18} /></span>
            <span><strong>{newOrders} طلبات جديدة</strong><small>بانتظار بدء التجهيز</small></span>
            <Icon name="chevron" size={17} />
          </button>
          <button type="button" className="task-row" onClick={() => onNavigate('inventory')}>
            <span className="task-icon amber"><Icon name="warning" size={18} /></span>
            <span><strong>{lowStockCount} منتجات منخفضة</strong><small>{dashboard.data?.outOfStockCount ?? 0} نفدت من المخزون</small></span>
            <Icon name="chevron" size={17} />
          </button>
          <button type="button" className="task-row" onClick={() => onNavigate('accounting')}>
            <span className="task-icon green"><Icon name="accounting" size={18} /></span>
            <span><strong>المحاسبة غير مرتبطة</strong><small>جهّز الربط عند اختيار النظام</small></span>
            <Icon name="chevron" size={17} />
          </button>
        </section>

        <section className="admin-panel recent-orders">
          <div className="panel-heading">
            <div><h3>أحدث الطلبات</h3><p>آخر الطلبات الواردة للمتجر</p></div>
            <button className="admin-text-button" type="button" onClick={() => onNavigate('orders')}>
              عرض الكل <Icon name="chevron" size={15} />
            </button>
          </div>
          {dashboard.error
            ? <p className="resource-message">{dashboard.error}</p>
            : <OrderTable orders={dashboard.data?.recentOrders ?? []} limit={4} />}
        </section>

        <section className="admin-panel inventory-panel">
          <div className="panel-heading">
            <div><h3>تنبيهات المخزون</h3><p>تابع المنتجات قبل نفادها</p></div>
            <button className="admin-text-button" type="button" onClick={() => onNavigate('inventory')}>
              إدارة المخزون <Icon name="chevron" size={15} />
            </button>
          </div>
          {inventory.error
            ? <p className="resource-message">{inventory.error}</p>
            : <StockList products={stock.filter((item) => item.quantity <= item.lowStockThreshold).slice(0, 5)} />}
        </section>
      </div>

      <div className="accounting-promo">
        <div className="accounting-promo-icon"><Icon name="accounting" size={23} /></div>
        <div>
          <strong>اربط حسابات متجرك بالمحاسبة</strong>
          <p>جهّز مزامنة المبيعات والرسوم والمرتجعات بعد تحديد برنامج المحاسبة.</p>
        </div>
        <button className="admin-button admin-button-dark" type="button" onClick={() => onNavigate('accounting')}>
          استكشف الربط <Icon name="arrow" size={16} />
        </button>
      </div>

      {dashboard.data?.topProducts?.length ? (
        <section className="admin-panel top-products-panel">
          <div className="panel-heading">
            <div><h3>توصيات وفرص المبيعات</h3><p>الأصناف الأعلى إيراداً خلال 7 أيام</p></div>
            <button className="admin-text-button" type="button" onClick={() => onNavigate('reports')}>
              عرض التقرير <Icon name="chevron" size={15} />
            </button>
          </div>
          <div className="top-products">
            {dashboard.data.topProducts.slice(0, 4).map((product, index) => (
              <div className="top-product-row" key={product.name}>
                <span>{String(index + 1).padStart(2, '0')}</span>
                <div>
                  <strong>{product.name}</strong>
                  <small>{product.quantity} قطعة · {formatPercent(product.share_percent)} من المبيعات</small>
                </div>
                <strong>{formatCents(product.revenue_cents)}</strong>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </>
  )
}

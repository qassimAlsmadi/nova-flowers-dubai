import type { AdminReportsData } from '@nova/shared'
import { SalesChart } from '../components/SalesChart'
import { orderStatusLabels } from '../constants'
import { useAdminResource } from '../hooks/useAdminResource'
import { formatCents } from '../lib/format'

export function ReportsView({ refreshKey }: { refreshKey: number }) {
  const reports = useAdminResource<AdminReportsData>('/api/v1/admin/reports', refreshKey)
  const data = reports.data

  if (reports.error) return <p className="resource-message">{reports.error}</p>
  if (reports.loading) return <p className="resource-message">جارٍ تحميل التقارير…</p>

  const summary = [
    ['إجمالي المبيعات غير الملغاة', formatCents(data?.gross_sales_cents ?? 0), 'آخر 7 أيام'],
    ['المبالغ المسجلة كمدفوعة', formatCents(data?.paid_sales_cents ?? 0), 'حسب حالة الطلب'],
    ['متوسط قيمة الطلب', formatCents(data?.average_order_cents ?? 0), 'غير الملغاة'],
    ['العملاء الفريدون', String(data?.customer_count ?? 0), 'للطلبات ضمن الفترة'],
  ] as const

  const topProducts = data?.topProducts ?? []
  const maxRevenue = topProducts[0]?.revenue_cents || 1

  return (
    <div className="reports-page">
      <div className="reports-grid">
        {summary.map(([heading, value, caption]) => (
          <article className="admin-panel report-card" key={heading}>
            <span>{heading}</span>
            <strong>{value}</strong>
            <p>{caption}</p>
          </article>
        ))}
      </div>

      <div className="analytics-grid">
        <section className="admin-panel report-chart-panel">
          <div className="panel-heading">
            <div><h3>اتجاه المبيعات</h3><p>مبيعات آخر 7 أيام بالدرهم الإماراتي</p></div>
            <span className="report-badge">7 أيام</span>
          </div>
          <SalesChart points={data?.daily ?? []} />
        </section>

        <section className="admin-panel report-chart-panel">
          <div className="panel-heading">
            <div><h3>المنتجات الأعلى إيراداً</h3><p>حسب الطلبات غير الملغاة</p></div>
          </div>
          <div className="top-products">
            {topProducts.map((product, index) => (
              <div className="top-product-row" key={product.name}>
                <span>{String(index + 1).padStart(2, '0')}</span>
                <div>
                  <strong>{product.name}</strong>
                  <small>{product.quantity} قطعة</small>
                  <i><b style={{ width: `${Math.max(6, (product.revenue_cents / maxRevenue) * 100)}%` }} /></i>
                </div>
                <strong>{formatCents(product.revenue_cents)}</strong>
              </div>
            ))}
            {topProducts.length === 0 && (
              <p className="empty-table">لا توجد بيانات منتجات ضمن الفترة.</p>
            )}
          </div>
        </section>
      </div>

      <section className="admin-panel funnel-panel">
        <div className="panel-heading">
          <div><h3>حالة الطلبات</h3><p>توزيع الطلبات خلال 7 أيام</p></div>
        </div>
        <div className="status-funnel">
          {(data?.statusCounts ?? []).map((item) => (
            <div className="funnel-row" key={item.status}>
              <span>{orderStatusLabels[item.status] ?? item.status}</span>
              <i>
                <b
                  style={{
                    width: `${Math.max(4, (item.count / Math.max(1, data?.orders_count ?? 1)) * 100)}%`,
                  }}
                />
              </i>
              <strong>{item.count}</strong>
            </div>
          ))}
        </div>
      </section>

      <p className="report-disclaimer">
        <strong>وضوح التقرير:</strong> هذه مؤشرات تشغيلية وليست قائمة أرباح وخسائر أو تسويات
        ضريبية. لا تُستخرج التكلفة والربح والضريبة والمرتجعات إلا بعد ربط المحاسبة والدفع.
      </p>
    </div>
  )
}

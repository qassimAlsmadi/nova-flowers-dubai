import { useState } from 'react'
import type { AdminOrder, OrderStatus } from '@nova/shared'
import { Feedback } from '../components/Feedback'
import { Icon } from '../components/Icon'
import {
  nextOrderStatuses,
  orderFilters,
  orderStatusLabels,
  orderStatusTones,
} from '../constants'
import { useAdminMutation } from '../hooks/useAdminMutation'
import { useAdminResource } from '../hooks/useAdminResource'
import { formatCents, formatDate } from '../lib/format'

interface OrdersViewProps {
  csrfToken: string
  refreshKey: number
  onMutated: () => void
  initialSearch: string
}

export function OrdersView({ csrfToken, refreshKey, onMutated, initialSearch }: OrdersViewProps) {
  const [query, setQuery] = useState(initialSearch)
  const [filter, setFilter] = useState<OrderStatus | ''>('')
  const [pendingId, setPendingId] = useState('')
  const { notice, error, mutate } = useAdminMutation(csrfToken, onMutated)
  const path = `/api/v1/admin/orders?status=${encodeURIComponent(filter)}&q=${encodeURIComponent(query)}`
  const ordersResource = useAdminResource<{ orders: AdminOrder[] }>(path, refreshKey)

  return (
    <section className="admin-panel data-panel">
      <div className="data-toolbar">
        <div className="filter-tabs">
          {orderFilters.map((option) => (
            <button
              key={option.label}
              className={filter === option.status ? 'active' : ''}
              type="button"
              onClick={() => setFilter(option.status)}
            >
              {option.label}
            </button>
          ))}
        </div>
        <label className="table-search">
          <Icon name="search" size={17} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="ابحث برقم الطلب أو العميل"
          />
        </label>
      </div>

      <Feedback error={error} notice={notice} />

      {ordersResource.error ? (
        <p className="resource-message">{ordersResource.error}</p>
      ) : ordersResource.loading ? (
        <p className="resource-message">جارٍ تحميل الطلبات…</p>
      ) : (
        <div className="table-scroll">
          <table className="admin-table">
            <thead>
              <tr>
                <th>رقم الطلب</th>
                <th>العميل</th>
                <th>المنتجات</th>
                <th>التاريخ</th>
                <th>الإجمالي</th>
                <th>الدفع</th>
                <th>الحالة</th>
                <th>تحديث</th>
              </tr>
            </thead>
            <tbody>
              {ordersResource.data?.orders.map((order) => (
                <tr key={order.id}>
                  <td className="order-number">{order.orderNumber}</td>
                  <td>{order.customer}<small className="table-subtext">{order.phone}</small></td>
                  <td>{order.items.map((item) => `${item.name} × ${item.quantity}`).join('، ')}</td>
                  <td className="table-muted">{formatDate(order.createdAt)}</td>
                  <td>{formatCents(order.totalCents)}</td>
                  <td>
                    <span className="order-status preparing">
                      {order.paymentStatus === 'not_configured' ? 'غير مربوط' : order.paymentStatus}
                    </span>
                  </td>
                  <td>
                    <span className={`order-status ${orderStatusTones[order.status] ?? 'paid'}`}>
                      {orderStatusLabels[order.status] ?? order.status}
                    </span>
                  </td>
                  <td>
                    {order.status !== 'delivered' && order.status !== 'cancelled' && (
                      <select
                        aria-label={`تحديث حالة ${order.orderNumber}`}
                        value=""
                        disabled={pendingId === order.id}
                        onChange={(event) => {
                          setPendingId(order.id)
                          void mutate(`/api/v1/admin/orders/${order.id}`, 'PATCH', {
                            status: event.target.value,
                          }).finally(() => setPendingId(''))
                        }}
                      >
                        <option value="" disabled>تغيير</option>
                        {nextOrderStatuses[order.status].map((status) => (
                          <option value={status} key={status}>{orderStatusLabels[status]}</option>
                        ))}
                      </select>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {ordersResource.data?.orders.length === 0 && (
            <p className="empty-table">لا توجد طلبات تطابق البحث.</p>
          )}
        </div>
      )}
    </section>
  )
}

import type { AdminOrder } from '@nova/shared'
import { orderStatusLabels, orderStatusTones } from '../constants'
import { formatCents, formatDate } from '../lib/format'

export function OrderTable({ orders, limit }: { orders: AdminOrder[]; limit?: number }) {
  const visibleOrders = limit ? orders.slice(0, limit) : orders

  return (
    <div className="table-scroll">
      <table className="admin-table">
        <thead>
          <tr>
            <th>رقم الطلب</th>
            <th>العميل</th>
            <th>المنتجات</th>
            <th>التاريخ</th>
            <th>الإجمالي</th>
            <th>الحالة</th>
          </tr>
        </thead>
        <tbody>
          {visibleOrders.map((order) => (
            <tr key={order.id}>
              <td className="order-number">{order.orderNumber}</td>
              <td>{order.customer}</td>
              <td>{order.items.map((item) => item.name).join('، ')}</td>
              <td className="table-muted">{formatDate(order.createdAt)}</td>
              <td>{formatCents(order.totalCents)}</td>
              <td>
                <span className={`order-status ${orderStatusTones[order.status] ?? 'paid'}`}>
                  {orderStatusLabels[order.status] ?? order.status}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {orders.length === 0 && <p className="empty-table">لا توجد طلبات بعد.</p>}
    </div>
  )
}

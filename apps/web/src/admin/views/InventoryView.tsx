import type { AdminProduct } from '@nova/shared'
import { Feedback } from '../components/Feedback'
import { Icon } from '../components/Icon'
import { useAdminMutation } from '../hooks/useAdminMutation'
import { useAdminResource } from '../hooks/useAdminResource'

interface InventoryViewProps {
  csrfToken: string
  refreshKey: number
  onMutated: () => void
}

export function InventoryView({ csrfToken, refreshKey, onMutated }: InventoryViewProps) {
  const { notice, error, mutate } = useAdminMutation(csrfToken, onMutated)
  const inventory = useAdminResource<{ inventory: AdminProduct[] }>(
    '/api/v1/admin/inventory',
    refreshKey,
  )

  return (
    <div className="admin-panel data-panel">
      <div className="data-panel-head">
        <div>
          <h3>مستويات المخزون</h3>
          <p>تُسجّل كل تسوية مع السبب والمستخدم في سجل الحركات.</p>
        </div>
        <span className="demo-pill">بيانات المتجر</span>
      </div>

      <Feedback error={error} notice={notice} />

      {inventory.error ? (
        <p className="resource-message">{inventory.error}</p>
      ) : inventory.loading ? (
        <p className="resource-message">جارٍ تحميل المخزون…</p>
      ) : (
        <div className="stock-list">
          {inventory.data?.inventory.map((item) => (
            <form
              className="stock-row inventory-edit-row"
              key={item.id}
              onSubmit={(event) => {
                event.preventDefault()
                const data = new FormData(event.currentTarget)
                void mutate(`/api/v1/admin/inventory/${item.id}/adjust`, 'POST', {
                  delta: Number(data.get('delta')),
                  reason: data.get('reason'),
                })
              }}
            >
              <span className={`stock-dot ${item.quantity === 0 ? 'out' : ''}`} />
              <div className="stock-name">
                <strong>{item.name}</strong>
                <small>{item.sku} · حد التنبيه {item.lowStockThreshold}</small>
              </div>
              <strong>{item.quantity} متبقي</strong>
              <input
                name="delta"
                aria-label={`تغيير كمية ${item.name}`}
                type="number"
                step="1"
                defaultValue="1"
              />
              <input
                name="reason"
                aria-label={`سبب تعديل ${item.name}`}
                required
                maxLength={200}
                placeholder="سبب التعديل"
              />
              <button className="admin-button admin-button-outline" type="submit">تسوية</button>
            </form>
          ))}
        </div>
      )}

      <div className="inventory-note">
        <Icon name="warning" size={18} />
        <span>الطلب الجديد لا يخصم المخزون؛ يُحجز عند بدء التجهيز، ويُعاد عند الإلغاء وفقاً لسجل الحركات.</span>
      </div>
    </div>
  )
}

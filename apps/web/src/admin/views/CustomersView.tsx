import { useState } from 'react'
import type { AdminCustomer, AdminInquiry } from '@nova/shared'
import { Feedback } from '../components/Feedback'
import { useAdminMutation } from '../hooks/useAdminMutation'
import { useAdminResource } from '../hooks/useAdminResource'

interface CustomersViewProps {
  csrfToken: string
  refreshKey: number
  onMutated: () => void
}

export function CustomersView({ csrfToken, refreshKey, onMutated }: CustomersViewProps) {
  const [pendingId, setPendingId] = useState('')
  const { notice, error, mutate } = useAdminMutation(csrfToken, onMutated)
  const customers = useAdminResource<{ customers: AdminCustomer[] }>(
    '/api/v1/admin/customers',
    refreshKey,
  )
  const inquiries = useAdminResource<{ inquiries: AdminInquiry[] }>(
    '/api/v1/admin/inquiries',
    refreshKey,
  )

  return (
    <div className="crm-stack">
      <Feedback error={error} notice={notice} />

      <div className="admin-panel data-panel">
        <div className="data-panel-head">
          <div>
            <h3>العملاء</h3>
            <p>بيانات أساسية لازمة للطلبات؛ لا توجد أدوات تسويق أو تصدير جماعي.</p>
          </div>
          <span className="demo-pill">بيانات المتجر</span>
        </div>
        {customers.error ? (
          <p className="resource-message">{customers.error}</p>
        ) : customers.loading ? (
          <p className="resource-message">جارٍ تحميل العملاء…</p>
        ) : (
          <>
            <div className="customer-metrics">
              <article>
                <span>إجمالي العملاء</span>
                <strong>{customers.data?.customers.length ?? 0}</strong>
              </article>
              <article>
                <span>طلبات مسجلة</span>
                <strong>{customers.data?.customers.reduce((sum, item) => sum + item.order_count, 0) ?? 0}</strong>
              </article>
              <article><span>موافقة الخصوصية</span><strong>مسجلة</strong></article>
            </div>
            <div className="customer-list">
              {customers.data?.customers.map((customer) => (
                <div className="customer-row" key={customer.id}>
                  <span className="customer-avatar">{customer.name.charAt(0)}</span>
                  <strong>{customer.name}</strong>
                  <span>{customer.order_count} طلب</span>
                  <span className="table-muted" dir="ltr">{customer.phone}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="admin-panel data-panel">
        <div className="data-panel-head">
          <div>
            <h3>استفسارات العملاء</h3>
            <p>البيانات الشخصية متاحة لموظفي الإدارة المصرح لهم فقط.</p>
          </div>
        </div>
        {inquiries.error ? (
          <p className="resource-message">{inquiries.error}</p>
        ) : inquiries.loading ? (
          <p className="resource-message">جارٍ تحميل الاستفسارات…</p>
        ) : inquiries.data?.inquiries.length ? (
          <div className="inquiry-list">
            {inquiries.data.inquiries.map((inquiry) => (
              <article className="inquiry-row" key={inquiry.id}>
                <div>
                  <strong>{inquiry.customer_name} · {inquiry.topic}</strong>
                  <small dir="ltr">{inquiry.customer_phone}</small>
                  <p>{inquiry.message}</p>
                </div>
                <select
                  aria-label={`حالة استفسار ${inquiry.customer_name}`}
                  value={inquiry.status}
                  disabled={pendingId === inquiry.id}
                  onChange={(event) => {
                    setPendingId(inquiry.id)
                    void mutate(`/api/v1/admin/inquiries/${inquiry.id}`, 'PATCH', {
                      status: event.target.value,
                    }).finally(() => setPendingId(''))
                  }}
                >
                  <option value="new">جديد</option>
                  <option value="in_progress">قيد المتابعة</option>
                  <option value="resolved">تم الحل</option>
                  <option value="closed">مغلق</option>
                </select>
              </article>
            ))}
          </div>
        ) : (
          <p className="empty-table">لا توجد استفسارات مسجلة.</p>
        )}
      </div>
    </div>
  )
}

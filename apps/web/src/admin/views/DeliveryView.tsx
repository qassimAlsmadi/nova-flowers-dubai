import type { AdminSettingsResponse } from '@nova/shared'
import { Icon } from '../components/Icon'
import { useAdminMutation } from '../hooks/useAdminMutation'
import { useAdminResource } from '../hooks/useAdminResource'

const deliveryOptions = [
  ['توصيل اليوم نفسه', 'يفعّل بعد التحقق من تغطية الرمز البريدي والسعة المتاحة.'],
  ['توصيل اليوم التالي', 'يجب تحديد مدينة الاستلام والتسليم وتكلفة المزود.'],
  ['موعد يختاره العميل', 'يتطلب مزامنة الفترات المتاحة قبل الدفع النهائي.'],
] as const

interface DeliveryViewProps {
  csrfToken: string
  refreshKey: number
  onMutated: () => void
}

export function DeliveryView({ csrfToken, refreshKey, onMutated }: DeliveryViewProps) {
  const { error, mutate } = useAdminMutation(csrfToken, onMutated)
  const settings = useAdminResource<AdminSettingsResponse>('/api/v1/admin/settings', refreshKey)

  return (
    <div className="commerce-page">
      <section className="admin-panel data-panel">
        <div className="data-panel-head">
          <div>
            <h3>مزودو التوصيل في الإمارات</h3>
            <p>اختر المزود واحفظ التفضيل؛ لا تُرسل شحنات حتى تفعيل حساب مزود فعلي.</p>
          </div>
          <span className="connection-status"><i /> غير مربوط</span>
        </div>

        {error && <p className="form-feedback error" role="alert">{error}</p>}
        {settings.error ? (
          <p className="resource-message">{settings.error}</p>
        ) : settings.loading ? (
          <p className="resource-message">جارٍ تحميل خيارات التوصيل…</p>
        ) : (
          <div className="provider-grid">
            {settings.data?.providers.delivery.map((provider) => (
              <article className="provider-card" key={provider.id}>
                <span className="provider-logo">{provider.name.slice(0, 1)}</span>
                <div><strong>{provider.name}</strong><p>{provider.scope}</p></div>
                <button
                  type="button"
                  className="admin-button admin-button-outline"
                  onClick={() => void mutate('/api/v1/admin/settings', 'PATCH', {
                    key: 'delivery',
                    value: {
                      provider: provider.id,
                      name: provider.name,
                      status: 'pending_credentials',
                    },
                  })}
                >
                  اختيار المزود
                </button>
              </article>
            ))}
          </div>
        )}

        <div className="delivery-options">
          {deliveryOptions.map(([heading, detail]) => (
            <article key={heading}>
              <span className="delivery-icon"><Icon name="delivery" /></span>
              <div><strong>{heading}</strong><p>{detail}</p></div>
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}

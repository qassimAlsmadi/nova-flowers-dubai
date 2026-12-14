import type { AdminSettingsResponse } from '@nova/shared'
import { Feedback } from '../components/Feedback'
import { Icon } from '../components/Icon'
import { useAdminMutation } from '../hooks/useAdminMutation'
import { useAdminResource } from '../hooks/useAdminResource'

interface SettingsViewProps {
  csrfToken: string
  refreshKey: number
  onMutated: () => void
}

export function SettingsView({ csrfToken, refreshKey, onMutated }: SettingsViewProps) {
  const { notice, error, mutate } = useAdminMutation(csrfToken, onMutated)
  const settings = useAdminResource<AdminSettingsResponse>('/api/v1/admin/settings', refreshKey)

  if (settings.error) return <p className="resource-message">{settings.error}</p>
  if (settings.loading) return <p className="resource-message">جارٍ تحميل الإعدادات…</p>

  return (
    <div className="settings-page">
      <section className="admin-panel settings-section">
        <div className="data-panel-head">
          <div>
            <h3>طرق الدفع الإماراتية</h3>
            <p>احفظ مزوداً مقترحاً عند اكتمال اعتماد حساب التاجر.</p>
          </div>
          <span className="connection-status"><i /> غير مربوط</span>
        </div>
        <div className="provider-grid">
          {settings.data?.providers.payments.map((provider) => (
            <article className="provider-card" key={provider.id}>
              <span className="provider-logo">{provider.name.slice(0, 1)}</span>
              <div><strong>{provider.name}</strong><p>{provider.methods.join(' · ')}</p></div>
              <button
                type="button"
                className="admin-button admin-button-outline"
                onClick={() => void mutate('/api/v1/admin/settings', 'PATCH', {
                  key: 'payments',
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
      </section>

      <section className="admin-panel settings-section">
        <div className="data-panel-head">
          <div>
            <h3>معلومات المتجر والإشعارات</h3>
            <p>سياسات واضحة وبيانات تشغيلية قابلة للمراجعة.</p>
          </div>
        </div>
        <div className="settings-actions">
          <button
            type="button"
            className="setting-action"
            onClick={() => void mutate('/api/v1/admin/settings', 'PATCH', {
              key: 'notifications',
              value: {
                stockAlert: true,
                orderAlert: true,
                channels: ['in_app'],
                status: 'configured',
              },
            })}
          >
            <span className="task-icon rose"><Icon name="bell" size={18} /></span>
            <span>
              <strong>تنبيهات الطلب والمخزون</strong>
              <small>داخل لوحة الإدارة بعد حفظ الإعداد</small>
            </span>
            <Icon name="chevron" size={16} />
          </button>
          <button
            type="button"
            className="setting-action"
            onClick={() => void mutate('/api/v1/admin/settings', 'PATCH', {
              key: 'privacy',
              value: { consentRequired: true, retentionPolicy: 'review_required' },
            })}
          >
            <span className="task-icon green"><Icon name="check" size={18} /></span>
            <span>
              <strong>سياسة الموافقة والخصوصية</strong>
              <small>مطلوبة قبل معالجة بيانات العملاء</small>
            </span>
            <Icon name="chevron" size={16} />
          </button>
          <button
            type="button"
            className="setting-action"
            onClick={() => void mutate('/api/v1/admin/settings', 'PATCH', {
              key: 'store',
              value: {
                name: 'زهور نوفا',
                currency: 'AED',
                market: 'Dubai, UAE',
                status: 'draft',
              },
            })}
          >
            <span className="task-icon amber"><Icon name="products" size={18} /></span>
            <span>
              <strong>بيانات المتجر الأساسية</strong>
              <small>الدرهم الإماراتي والسوق والإعدادات التجارية</small>
            </span>
            <Icon name="chevron" size={16} />
          </button>
        </div>
        <Feedback error={error} notice={notice} />
      </section>
    </div>
  )
}

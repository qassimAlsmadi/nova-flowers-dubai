import type { AdminSettingsResponse } from '@nova/shared'
import { Icon } from '../components/Icon'
import type { ViewKey } from '../constants'
import { useAdminMutation } from '../hooks/useAdminMutation'
import { useAdminResource } from '../hooks/useAdminResource'

const steps = [
  ['01', 'اختيار النظام', 'تحديد البرنامج المحاسبي وطريقة الربط المناسبة.'],
  ['02', 'مطابقة الحسابات', 'ربط المبيعات والضريبة والرسوم والتوصيل والمرتجعات ببنودها.'],
  ['03', 'اختبار المزامنة', 'مراجعة قيد تجريبي ومنع تكرار القيود قبل التشغيل.'],
] as const

interface AccountingViewProps {
  csrfToken: string
  refreshKey: number
  onMutated: () => void
  onNavigate: (view: ViewKey) => void
}

export function AccountingView({
  csrfToken,
  refreshKey,
  onMutated,
  onNavigate,
}: AccountingViewProps) {
  const { error, mutate } = useAdminMutation(csrfToken, onMutated)
  const settings = useAdminResource<AdminSettingsResponse>('/api/v1/admin/settings', refreshKey)

  return (
    <div className="accounting-page">
      <section className="accounting-status-panel">
        <div className="accounting-icon-large"><Icon name="accounting" size={28} /></div>
        <div className="accounting-status-copy">
          <span className="connection-status"><i /> غير مرتبط</span>
          <h3>ربط المحاسبة بخطوات آمنة</h3>
          <p>
            لا يوجد برنامج محاسبة محدد أو حساب تاجر متصل حالياً. هذه الشاشة تعرض مسار الربط
            المقترح فقط.
          </p>
        </div>
        <button
          className="admin-button admin-button-outline"
          type="button"
          onClick={() => onNavigate('settings')}
        >
          إعداد التكامل <Icon name="chevron" size={16} />
        </button>
      </section>

      {error && <p className="form-feedback error" role="alert">{error}</p>}
      {settings.error ? (
        <p className="resource-message">{settings.error}</p>
      ) : settings.loading ? (
        <p className="resource-message">جارٍ تحميل أنظمة المحاسبة…</p>
      ) : (
        <div className="provider-grid">
          {settings.data?.providers.accounting.map((provider) => (
            <article className="provider-card" key={provider.id}>
              <span className="provider-logo">{provider.name.slice(0, 1)}</span>
              <div>
                <strong>{provider.name}</strong>
                <p>ربط المبيعات والضريبة والرسوم والمرتجعات</p>
              </div>
              <button
                type="button"
                className="admin-button admin-button-outline"
                onClick={() => void mutate('/api/v1/admin/settings', 'PATCH', {
                  key: 'accounting',
                  value: { provider: provider.id, name: provider.name, status: 'pending_credentials' },
                })}
              >
                اختيار النظام
              </button>
            </article>
          ))}
        </div>
      )}

      <div className="accounting-steps">
        {steps.map(([number, heading, detail]) => (
          <article className="accounting-step" key={number}>
            <span>{number}</span>
            <div><h4>{heading}</h4><p>{detail}</p></div>
          </article>
        ))}
      </div>

      <div className="secure-note">
        <Icon name="check" size={18} />
        <span>
          مفاتيح الربط تحفظ على الخادم فقط عند تنفيذ التكامل، ولا توضع في واجهة المتصفح أو
          GitHub.
        </span>
      </div>
    </div>
  )
}

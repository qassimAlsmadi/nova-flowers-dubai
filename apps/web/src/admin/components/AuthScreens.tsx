import { useState } from 'react'
import { apiRequest } from '../lib/api'

interface AdminLoginProps {
  onSignedIn: (email: string, csrfToken: string) => void
}

export function AdminLogin({ onSignedIn }: AdminLoginProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [totpCode, setTotpCode] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  return (
    <div className="admin-auth-screen" dir="rtl">
      <form
        className="admin-auth-card"
        onSubmit={(event) => {
          event.preventDefault()
          setError('')
          setSubmitting(true)
          void apiRequest<{ email: string; csrfToken: string }>('/api/v1/admin/login', {
            method: 'POST',
            body: JSON.stringify({ email, password, totpCode }),
          })
            .then((session) => onSignedIn(session.email, session.csrfToken))
            .catch((reason: unknown) => {
              setError(reason instanceof Error ? reason.message : 'تعذر تسجيل الدخول.')
            })
            .finally(() => setSubmitting(false))
        }}
      >
        <span className="admin-brand-mark">ن</span>
        <p className="admin-eyebrow">زهور نوفا · إدارة المتجر</p>
        <h1>تسجيل الدخول</h1>
        <p>استخدم بيانات الإدارة التي أُعدت في إعدادات خادم API.</p>
        <label>
          البريد الإلكتروني
          <input
            type="email"
            autoComplete="username"
            required
            maxLength={254}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <label>
          كلمة المرور
          <input
            type="password"
            autoComplete="current-password"
            required
            maxLength={256}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        <label>
          رمز المصادقة الثنائية
          <input
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            minLength={6}
            maxLength={6}
            required
            value={totpCode}
            onChange={(event) => setTotpCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
          />
        </label>
        {error && <p className="form-feedback error" role="alert">{error}</p>}
        <button className="admin-button admin-button-dark" type="submit" disabled={submitting}>
          {submitting ? 'جارٍ التحقق…' : 'دخول آمن'}
        </button>
        <small>يلزم كلمة المرور ورمز تطبيق المصادقة الثنائية. لا يوجد دخول افتراضي.</small>
      </form>
    </div>
  )
}

export function AdminOffline({ message }: { message: string }) {
  return (
    <div className="admin-auth-screen" dir="rtl">
      <div className="admin-auth-card">
        <span className="admin-brand-mark">ن</span>
        <h1>لوحة الإدارة غير متصلة</h1>
        <p>{message}</p>
        <p>
          لا تعرض هذه الصفحة بيانات تجريبية كأنها بيانات المتجر. تحقق من خادم API وإعداداته ثم
          أعد تحميل الصفحة.
        </p>
        <button
          className="admin-button admin-button-dark"
          type="button"
          onClick={() => window.location.reload()}
        >
          إعادة المحاولة
        </button>
      </div>
    </div>
  )
}

export function AdminLoading() {
  return (
    <div className="admin-auth-screen" dir="rtl">
      <div className="admin-auth-card">
        <span className="admin-brand-mark">ن</span>
        <p>جارٍ التحقق من جلسة الإدارة…</p>
      </div>
    </div>
  )
}

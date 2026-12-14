import { useState } from 'react'
import type { FormEvent } from 'react'
import { occasions, serviceIdeas } from '../content'
import { submitInquiry } from '../lib/api'

interface InquirySectionProps {
  inquiryType: string
  onInquiryTypeChange: (value: string) => void
  details: string
  onDetailsChange: (value: string) => void
}

export function InquirySection({
  inquiryType,
  onInquiryTypeChange,
  details,
  onDetailsChange,
}: InquirySectionProps) {
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [sent, setSent] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    setNotice('')
    const form = new FormData(event.currentTarget)
    try {
      const message = await submitInquiry({
        customerName: String(form.get('name') ?? ''),
        phone: String(form.get('phone') ?? ''),
        topic: String(form.get('interest') ?? ''),
        message: String(form.get('details') ?? ''),
        privacyConsent: form.get('privacyConsent') === 'on',
      })
      setNotice(message)
      setSent(true)
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'تعذر تسجيل الاستفسار.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="quote-section" id="quote">
      <div className="quote-heading reveal">
        <p className="eyebrow"><span /> استشارة أو طلب خاص</p>
        <h2>ما الذي ترغب في تنسيقه؟</h2>
      </div>
      {sent ? (
        <div className="success-state" role="status">
          <strong>وصل استفسارك</strong>
          <p>{notice}</p>
          <button type="button" onClick={() => setSent(false)}>إرسال طلب آخر</button>
        </div>
      ) : (
        <form className="quote-form" onSubmit={handleSubmit}>
          <label><span>الاسم</span><input name="name" autoComplete="name" required /></label>
          <label>
            <span>رقم الهاتف · الإمارات</span>
            <input name="phone" type="tel" autoComplete="tel" placeholder="+971" required />
          </label>
          <label>
            <span>نوع الاستفسار</span>
            <select
              name="interest"
              value={inquiryType}
              onChange={(event) => onInquiryTypeChange(event.target.value)}
              required
            >
              <option value="" disabled>اختر ما يناسبك</option>
              <option value="باقة لمناسبة">باقة لمناسبة</option>
              <option value="استفسار عن طلب متجر">استفسار عن طلب متجر</option>
              <option value="هدايا للشركات">هدايا للشركات</option>
              {serviceIdeas.map((service) => (
                <option key={service.title} value={service.title}>{service.title}</option>
              ))}
              {occasions.map((occasion) => (
                <option key={occasion} value={`باقة ${occasion}`}>باقة · {occasion}</option>
              ))}
            </select>
          </label>
          <label className="full-field">
            <span>ما الذي تبحث عنه؟</span>
            <textarea
              name="details"
              rows={3}
              required
              value={details}
              onChange={(event) => onDetailsChange(event.target.value)}
            />
          </label>
          <label className="quote-consent full-field">
            <input name="privacyConsent" type="checkbox" required />
            <span>أوافق على استخدام بيانات التواصل للرد على هذا الاستفسار.</span>
          </label>
          {error && <p className="form-feedback error full-field" role="alert">{error}</p>}
          <button className="button button-primary" type="submit" disabled={submitting}>
            {submitting ? 'جارٍ الإرسال…' : 'إرسال الاستفسار'} <span>←</span>
          </button>
        </form>
      )}
    </section>
  )
}

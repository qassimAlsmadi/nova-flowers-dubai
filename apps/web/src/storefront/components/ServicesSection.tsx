import { serviceIdeas } from '../content'

export function ServicesSection({ onSelect }: { onSelect: (title: string) => void }) {
  return (
    <section className="service-ideas" id="services" aria-labelledby="services-title">
      <div className="service-heading reveal">
        <p className="eyebrow"><span /> خدمات فرع تنسيق الحدائق</p>
        <h2 id="services-title">الأشجار والعشب والزهور</h2>
        <p>
          هذه فئات مبنية على وصف العميل، وتحتاج تفاصيل التنفيذ والأسعار وصور الأعمال الفعلية
          قبل النشر التجاري.
        </p>
      </div>
      <div className="service-grid">
        {serviceIdeas.map((service) => (
          <article className="service-card reveal" key={service.title}>
            <span className="service-number">{service.icon}</span>
            <h3>{service.title}</h3>
            <p>{service.detail}</p>
            <a href="#quote" onClick={() => onSelect(service.title)}>
              ناقش الفكرة <span aria-hidden="true">←</span>
            </a>
          </article>
        ))}
      </div>
    </section>
  )
}

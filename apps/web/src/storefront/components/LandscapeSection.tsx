import { assetUrl } from '../lib/assets'

export function LandscapeSection() {
  return (
    <section className="landscape-section" id="landscape">
      <div className="landscape-copy reveal">
        <p className="eyebrow light"><span /> فرع تنسيق الحدائق والمناظر الطبيعية</p>
        <h2>حديقتك، على ذوقك.</h2>
        <p>
          الأشجار والعشب الصناعي والزهور ضمن قسم مستقل لأعمال تنسيق المساحات. تفاصيل الخدمات
          ونطاق التنفيذ تُعتمد من الشركة قبل استقبال الطلبات.
        </p>
        <a className="button button-light" href="#services">استكشف الأفكار <span>←</span></a>
      </div>
      <div className="landscape-gallery reveal" aria-label="صور إلهامية وليست مشاريع موثقة للشركة">
        <div className="landscape-card landscape-main">
          <img src={assetUrl('/images/garden-event.jpg')} alt="تنسيق حدائق وأزهار لمساحة خارجية" loading="lazy" />
          <span>إلهام للحدائق والأشجار</span>
        </div>
        <div className="landscape-card landscape-small">
          <img src={assetUrl('/images/botanical-leaves.jpg')} alt="أوراق نباتات خضراء كثيفة" loading="lazy" />
          <span>تفاصيل نباتية · صورة إلهامية</span>
        </div>
        <div className="landscape-card landscape-wide">
          <img src={assetUrl('/images/bouquet-editorial.jpg')} alt="تنسيق نباتي طبيعي" loading="lazy" />
          <span>إلهام لتنسيق الزهور</span>
        </div>
      </div>
    </section>
  )
}

import { assetUrl } from '../lib/assets'

export function Hero() {
  return (
    <section className="hero" id="top">
      <div className="hero-content">
        <p className="eyebrow"><span /> دبي، الإمارات العربية المتحدة</p>
        <h1>ورد يليق <em>بلحظتك</em></h1>
        <p className="hero-lede">
          باقات ورد ونباتات وهدايا، مع أفكار لتنسيق الحدائق والشرفات في دبي.
        </p>
        <div className="hero-actions">
          <a className="button button-primary" href="#shop">تسوق الآن <span>←</span></a>
          <a className="text-link" href="#landscape">استكشف خدماتنا <span>↓</span></a>
        </div>
      </div>
      <div className="hero-visual">
        <img
          className="hero-photo"
          src={assetUrl('/images/bouquet-editorial.jpg')}
          alt="باقة زهور ناعمة بألوان عاجية وزهرية"
          fetchPriority="high"
        />
        <span className="hero-photo-wash" />
        <div className="hero-note">
          <small>زهور نوفا · دبي</small>
          <strong>ورد على ذوقك</strong>
        </div>
      </div>
    </section>
  )
}

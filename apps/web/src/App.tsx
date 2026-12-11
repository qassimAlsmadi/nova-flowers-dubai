import { useEffect, useMemo, useRef, useState } from 'react'
import { DEMO_PRODUCTS as products, PRODUCT_CATEGORIES, formatAED as formatPrice } from '@nova/shared'
import type { Product } from '@nova/shared'
import AdminDashboard from './AdminDashboard'
import './App.css'

const businessBranches = [
  {
    name: 'متجر الورد والهدايا',
    detail: 'باقات ورد ونباتات وهدايا للمناسبات، مع كتالوج وأسعار تجريبية بانتظار اعتماد المنتجات الفعلية.',
    number: '01',
    href: '#shop',
    action: 'استكشف المتجر',
  },
  {
    name: 'تنسيق الحدائق والمناظر الطبيعية',
    detail: 'قسم مستقل لأعمال الأشجار والعشب الصناعي وتنسيق الزهور؛ تُضاف إليه صور المشاريع المنفذة بعد استلامها.',
    number: '02',
    href: '#landscape',
    action: 'استكشف أعمال التنسيق',
  },
]

const occasions = ['عيد ميلاد', 'ذكرى جميلة', 'شكر وتقدير', 'هدية للشركات']

const serviceIdeas = [
  { title: 'الأشجار والحدائق', detail: 'تنسيق الحدائق وزراعة الأشجار للفلل والمساحات الخارجية.', icon: '01' },
  { title: 'العشب الصناعي', detail: 'خدمة مقترحة لتركيب العشب الصناعي؛ تفاصيل التنفيذ والتغطية بانتظار اعتماد الشركة.', icon: '02' },
  { title: 'الزهور وتنسيق المساحات', detail: 'تنسيق الزهور للمساحات والمناسبات، إلى جانب متجر الباقات والهدايا.', icon: '03' },
]

function loadSavedCart(): Record<number, number> {
  const saved = window.localStorage.getItem('nova-demo-cart')
  if (!saved) return {}

  try {
    const parsed: unknown = JSON.parse(saved)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new TypeError('Saved cart must be a product quantity map')
    }

    return Object.fromEntries(
      Object.entries(parsed)
        .map(([id, quantity]) => [Number(id), quantity] as const)
        .filter(([id, quantity]) =>
          products.some((product) => product.id === id) &&
          typeof quantity === 'number' &&
          Number.isSafeInteger(quantity) &&
          quantity > 0,
        ),
    )
  } catch (error) {
    console.error('Could not restore the local demo cart; clearing invalid saved data.', error)
    window.localStorage.removeItem('nova-demo-cart')
    return {}
  }
}

function loadSavedFavorites(): Set<number> {
  const saved = window.localStorage.getItem('nova-demo-favorites')
  if (!saved) return new Set()

  try {
    const parsed: unknown = JSON.parse(saved)
    if (!Array.isArray(parsed)) {
      throw new TypeError('Saved favorites must be a list of product ids')
    }
    return new Set(
      parsed.filter((id): id is number =>
        typeof id === 'number' &&
        Number.isSafeInteger(id) &&
        products.some((product) => product.id === id),
      ),
    )
  } catch (error) {
    console.error('Could not restore the local demo favorites; clearing invalid saved data.', error)
    window.localStorage.removeItem('nova-demo-favorites')
    return new Set()
  }
}

function StorefrontApp() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const [activeCategory, setActiveCategory] = useState('الكل')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [cart, setCart] = useState<Record<number, number>>(loadSavedCart)
  const [favorites, setFavorites] = useState<Set<number>>(loadSavedFavorites)
  const [quickView, setQuickView] = useState<Product | null>(null)
  const [orderSent, setOrderSent] = useState(false)
  const [cartMessage, setCartMessage] = useState('')
  const [inquiryType, setInquiryType] = useState('')
  const cartTriggerRef = useRef<HTMLButtonElement>(null)
  const quickViewTriggerRef = useRef<HTMLButtonElement>(null)
  const cartWasOpenRef = useRef(false)

  const filteredProducts = products.filter((product) => {
    const categoryMatches = activeCategory === 'الكل' || product.category === activeCategory
    const query = searchQuery.trim().toLocaleLowerCase('ar')
    const searchMatches = !query || `${product.name} ${product.category}`.toLocaleLowerCase('ar').includes(query)
    const favoriteMatches = !favoritesOnly || favorites.has(product.id)
    return categoryMatches && searchMatches && favoriteMatches
  })

  const cartCount = useMemo(() => Object.values(cart).reduce((sum, quantity) => sum + quantity, 0), [cart])
  const cartTotal = useMemo(
    () => products.reduce((sum, product) => sum + (cart[product.id] || 0) * product.price, 0),
    [cart],
  )

  const addToCart = (id: number) => {
    setCart((current) => ({ ...current, [id]: (current[id] || 0) + 1 }))
    const addedProduct = products.find((product) => product.id === id)
    if (addedProduct) setCartMessage(`أُضيفت ${addedProduct.name} إلى سلتك`)
  }

  const closeMenu = () => setMenuOpen(false)

  useEffect(() => {
    window.localStorage.setItem('nova-demo-cart', JSON.stringify(cart))
  }, [cart])

  useEffect(() => {
    window.localStorage.setItem('nova-demo-favorites', JSON.stringify([...favorites]))
  }, [favorites])

  useEffect(() => {
    if (!cartMessage) return
    const timeout = window.setTimeout(() => setCartMessage(''), 2600)
    return () => window.clearTimeout(timeout)
  }, [cartMessage])

  useEffect(() => {
    if (!quickView) {
      quickViewTriggerRef.current?.focus()
      return
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setQuickView(null)
    }
    window.addEventListener('keydown', handleKeyDown)
    document.body.style.overflow = 'hidden'
    document.querySelector<HTMLButtonElement>('.quick-view-close')?.focus()
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = ''
    }
  }, [quickView])

  useEffect(() => {
    if (!cartOpen) {
      if (cartWasOpenRef.current) cartTriggerRef.current?.focus()
      cartWasOpenRef.current = false
      return
    }
    cartWasOpenRef.current = true
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setCartOpen(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    document.body.style.overflow = 'hidden'
    document.querySelector<HTMLButtonElement>('.cart-heading button')?.focus()
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = ''
    }
  }, [cartOpen])

  useEffect(() => {
    const elements = document.querySelectorAll<HTMLElement>('.reveal:not(.is-visible)')
    if (!('IntersectionObserver' in window)) {
      elements.forEach((element) => element.classList.add('is-visible'))
      return
    }

    const observer = new IntersectionObserver((entries, currentObserver) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible')
          currentObserver.unobserve(entry.target)
        }
      })
    }, { threshold: 0.12 })

    elements.forEach((element) => observer.observe(element))
    return () => observer.disconnect()
  }, [activeCategory, favorites, favoritesOnly, searchQuery])

  return (
    <div className="site-shell" dir="rtl">
      <div className="announcement">
        <span>تصوّر أولي لمتجر زهور وخدمات تنسيق في دبي</span>
        <span>البيانات تجريبية · لا تُرسل طلبات حقيقية</span>
      </div>

      <header className="topbar">
        <a className="brand" href="#top" onClick={closeMenu} aria-label="زهور نوفا - الرئيسية">
          <span className="brand-mark">ن</span>
          <span>
            <strong>زهور نوفا</strong>
            <small>Flowers &amp; Landscape</small>
          </span>
        </a>

        <nav className={menuOpen ? 'nav nav-open' : 'nav'} aria-label="التنقل الرئيسي">
          <a href="#shop" onClick={closeMenu}>تسوق الورد</a>
          <a href="#landscape" onClick={closeMenu}>تنسيق الحدائق</a>
          <a href="#branches" onClick={closeMenu}>فروع نوفا</a>
          <a href="#about" onClick={closeMenu}>عن نوفا</a>
        </nav>

        <div className="header-actions">
          <a className="header-phone" href="#quote">تواصل معنا</a>
          <button
            className="search-toggle"
            type="button"
            aria-label={searchOpen ? 'إغلاق البحث' : 'البحث عن ورد'}
            aria-expanded={searchOpen}
            onClick={() => setSearchOpen((open) => !open)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3" /><path d="m16 16 4.5 4.5" /></svg>
          </button>
          <button ref={cartTriggerRef} className="cart-button" type="button" onClick={() => setCartOpen(true)} aria-label={`السلة ${cartCount} عناصر`}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.4 10.2h9.8l2-7H6M9 20h.01M17 20h.01" /></svg>
            <span>{cartCount}</span>
          </button>
          <button
            className="menu-button"
            type="button"
            aria-label={menuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span /><span />
          </button>
        </div>
      </header>

      <main>
        <section className="hero" id="top">
          <div className="hero-content">
            <p className="eyebrow"><span /> دبي، الإمارات العربية المتحدة</p>
            <h1>ورد يليق <em>بلحظتك</em></h1>
            <p className="hero-lede">باقات ورد ونباتات وهدايا، مع أفكار لتنسيق الحدائق والشرفات في دبي.</p>
            <div className="hero-actions">
              <a className="button button-primary" href="#shop">تسوق الآن <span>←</span></a>
              <a className="text-link" href="#landscape">استكشف خدماتنا <span>↓</span></a>
            </div>
          </div>
          <div className="hero-visual">
            <img className="hero-photo" src="/images/bouquet-editorial.jpg" alt="باقة زهور ناعمة بألوان عاجية وزهرية" fetchPriority="high" />
            <span className="hero-photo-wash" />
            <div className="hero-note">
              <small>زهور نوفا · دبي</small>
              <strong>ورد على ذوقك</strong>
            </div>
          </div>
        </section>

        <section className="promise-strip reveal" aria-label="مميزات نوفا">
          <div><strong>هدايا للمناسبات</strong><span>لأعياد الميلاد والزيارات</span></div>
          <div><strong>ورد ونباتات</strong><span>باقات ونباتات داخلية</span></div>
          <div><strong>تنسيق المساحات</strong><span>أفكار للحدائق والشرفات</span></div>
        </section>

        <section className="shop-section" id="shop">
          <div className="section-heading reveal">
            <div>
              <p className="eyebrow"><span /> تشكيلة تجريبية · الأسعار بالدرهم</p>
              <h2>تسوق الورد والنباتات</h2>
            </div>
            <div className="category-tabs" role="tablist" aria-label="تصنيفات المنتجات">
              {['الكل', ...PRODUCT_CATEGORIES].map((category) => (
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeCategory === category}
                  className={activeCategory === category ? 'active' : ''}
                  onClick={() => setActiveCategory(category)}
                  key={category}
                >
                  {category}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            className={favoritesOnly ? 'favorites-filter active' : 'favorites-filter'}
            aria-pressed={favoritesOnly}
            onClick={() => setFavoritesOnly((active) => !active)}
          >
            <span aria-hidden="true">♡</span>
            المفضلة
            <small>{favorites.size}</small>
          </button>
          {searchOpen && (
            <div className="search-panel">
              <label htmlFor="product-search">ابحث عن زهرتك</label>
              <input
                autoFocus
                id="product-search"
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="مثال: باقة، ورد موسمي..."
              />
              <button type="button" onClick={() => { setSearchQuery(''); setSearchOpen(false) }}>إغلاق</button>
            </div>
          )}

          <div className="product-grid">
            {filteredProducts.map((product) => (
              <article className="product-card reveal" key={product.id}>
                <div className="product-image">
                  {product.label && <span className="product-label">{product.label}</span>}
                  <img src={product.image} alt={product.name} loading="lazy" />
                  <button
                    type="button"
                    className={favorites.has(product.id) ? 'wishlist-button is-favorite' : 'wishlist-button'}
                    aria-label={favorites.has(product.id) ? `إزالة ${product.name} من المفضلة` : `أضف ${product.name} للمفضلة`}
                    aria-pressed={favorites.has(product.id)}
                    onClick={() => setFavorites((current) => {
                      const next = new Set(current)
                      if (next.has(product.id)) next.delete(product.id)
                      else next.add(product.id)
                      return next
                    })}
                  >
                    {favorites.has(product.id) ? '♥' : '♡'}
                  </button>
                  <button
                    type="button"
                    className="quick-view"
                    onClick={(event) => {
                      quickViewTriggerRef.current = event.currentTarget
                      setQuickView(product)
                    }}
                  >
                    نظرة سريعة
                  </button>
                  <button type="button" className="quick-add" onClick={() => addToCart(product.id)} aria-label={`أضف ${product.name} للسلة`}>
                    <span>أضف للسلة</span> <b>+</b>
                  </button>
                </div>
                <div className="product-info">
                  <div>
                    <p>{product.category}</p>
                    <h3>{product.name}</h3>
                  </div>
                  <div className="price">
                    {product.oldPrice && <del>{formatPrice(product.oldPrice)}</del>}
                    <strong>{formatPrice(product.price)}</strong>
                  </div>
                </div>
              </article>
            ))}
          </div>
          {filteredProducts.length === 0 && (
            <p className="empty-results" role="status">
              {favoritesOnly && favorites.size === 0
                ? 'ما أضفت أي منتج للمفضلة بعد.'
                : 'ما لقينا زهور تطابق اختياراتك. جرب تغيير البحث أو التصنيف.'}
            </p>
          )}
        </section>

        <section className="occasion-section" aria-labelledby="occasion-title">
          <div className="occasion-heading reveal">
            <p className="eyebrow"><span /> اختَر المناسبة</p>
            <h2 id="occasion-title">اختر مناسبة الهدية</h2>
            <p>اختر المناسبة، وستظهر تلقائياً في نموذج الاستفسار.</p>
          </div>
          <div className="occasion-grid">
            {occasions.map((occasion, index) => (
              <button
                type="button"
                className="occasion-card reveal"
                key={occasion}
                onClick={() => {
                  setInquiryType(`باقة ${occasion}`)
                  document.querySelector('#quote')?.scrollIntoView({ behavior: 'smooth' })
                }}
              >
                <span>0{index + 1}</span>
                <strong>{occasion}</strong>
                <b aria-hidden="true">↖</b>
              </button>
            ))}
          </div>
        </section>

        <section className="landscape-section" id="landscape">
          <div className="landscape-copy reveal">
            <p className="eyebrow light"><span /> فرع تنسيق الحدائق والمناظر الطبيعية</p>
            <h2>حديقتك، على ذوقك.</h2>
            <p>الأشجار والعشب الصناعي والزهور ضمن قسم مستقل لأعمال تنسيق المساحات. تفاصيل الخدمات ونطاق التنفيذ تُعتمد من الشركة قبل استقبال الطلبات.</p>
            <a className="button button-light" href="#services">استكشف الأفكار <span>←</span></a>
          </div>
          <div className="landscape-gallery reveal" aria-label="صور إلهامية وليست مشاريع موثقة للشركة">
            <div className="landscape-card landscape-main">
              <img src="/images/garden-event.jpg" alt="تنسيق حدائق وأزهار لمساحة خارجية" loading="lazy" />
              <span>إلهام للحدائق والأشجار</span>
            </div>
            <div className="landscape-card landscape-small">
              <img src="/images/botanical-leaves.jpg" alt="أوراق نباتات خضراء كثيفة" loading="lazy" />
              <span>تفاصيل نباتية · صورة إلهامية</span>
            </div>
            <div className="landscape-card landscape-wide">
              <img src="/images/bouquet-editorial.jpg" alt="تنسيق نباتي طبيعي" loading="lazy" />
              <span>إلهام لتنسيق الزهور</span>
            </div>
          </div>
        </section>

        <section className="service-ideas" id="services" aria-labelledby="services-title">
          <div className="service-heading reveal">
            <p className="eyebrow"><span /> خدمات فرع تنسيق الحدائق</p>
            <h2 id="services-title">الأشجار والعشب والزهور</h2>
            <p>هذه فئات مبنية على وصف العميل، وتحتاج تفاصيل التنفيذ والأسعار وصور الأعمال الفعلية قبل النشر التجاري.</p>
          </div>
          <div className="service-grid">
            {serviceIdeas.map((service) => (
              <article className="service-card reveal" key={service.title}>
                <span className="service-number">{service.icon}</span>
                <h3>{service.title}</h3>
                <p>{service.detail}</p>
                <a href="#quote" onClick={() => setInquiryType(service.title)}>ناقش الفكرة <span aria-hidden="true">←</span></a>
              </article>
            ))}
          </div>
        </section>

        <section className="branches-section" id="branches">
          <div className="section-heading reveal">
            <div>
              <p className="eyebrow"><span /> قسمان لنشاط الشركة</p>
              <h2>فرعا نوفا</h2>
            </div>
          </div>
          <p className="branch-disclaimer">المقصود هنا فرعا النشاط المذكوران في وصف المشروع، وليس عناوين فروع جغرافية. بيانات المتجر والأعمال ما زالت تجريبية.</p>
          <div className="branch-grid">
            {businessBranches.map((branch) => (
              <article className="branch-card" key={branch.name}>
                <div className={`branch-visual branch-visual-${branch.number}`} aria-hidden="true">
                  <span>{branch.number}</span>
                </div>
                <div className="branch-info">
                  <h3>{branch.name}</h3>
                  <p>{branch.detail}</p>
                  <a href={branch.href}>{branch.action} <span aria-hidden="true">←</span></a>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="quote-section" id="quote">
          <div className="quote-heading reveal">
            <p className="eyebrow"><span /> استشارة أو طلب خاص</p>
            <h2>ما الذي ترغب في تنسيقه؟</h2>
          </div>
          {orderSent ? (
            <div className="success-state" role="status">
          <strong>تم التحقق من النموذج</strong>
          <p>هذه معاينة للواجهة فقط؛ لم يتم إرسال بياناتك أو تسجيل طلب.</p>
              <button type="button" onClick={() => setOrderSent(false)}>إرسال طلب آخر</button>
            </div>
          ) : (
            <form
              className="quote-form"
              onSubmit={(event) => {
                event.preventDefault()
                setOrderSent(true)
              }}
            >
              <label><span>الاسم</span><input name="name" autoComplete="name" required /></label>
              <label><span>رقم الهاتف · الإمارات</span><input name="phone" type="tel" autoComplete="tel" placeholder="+971" required /></label>
              <label>
                <span>نوع الاستفسار</span>
                <select name="interest" value={inquiryType} onChange={(event) => setInquiryType(event.target.value)} required>
                  <option value="" disabled>اختر ما يناسبك</option>
                  <option value="باقة لمناسبة">باقة لمناسبة</option>
                  <option value="هدايا للشركات">هدايا للشركات</option>
                  {serviceIdeas.map((service) => <option key={service.title} value={service.title}>{service.title}</option>)}
                  {occasions.map((occasion) => <option key={occasion} value={`باقة ${occasion}`}>باقة · {occasion}</option>)}
                </select>
              </label>
              <label className="full-field"><span>ما الذي تبحث عنه؟</span><textarea name="details" rows={3} required /></label>
              <button className="button button-primary" type="submit">معاينة الاستفسار <span>←</span></button>
            </form>
          )}
        </section>
      </main>

      <footer id="about">
        <a className="brand footer-brand" href="#top" aria-label="العودة للأعلى">
          <span className="brand-mark">ن</span>
          <span><strong>زهور نوفا</strong><small>Flowers &amp; Landscape</small></span>
        </a>
        <p>ورد وتنسيق مساحات<br />دبي، الإمارات العربية المتحدة</p>
        <div className="footer-links">
          <a href="#shop">المنتجات</a>
          <a href="#landscape">تنسيق الحدائق</a>
          <a href="#branches">فرعا النشاط</a>
        </div>
        <small className="copyright">© 2026 زهور نوفا</small>
      </footer>

      {cartOpen && (
        <>
          <button className="cart-backdrop" type="button" aria-label="إغلاق السلة" onClick={() => setCartOpen(false)} />
          <aside className="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="cart-title">
            <div className="cart-heading">
              <h2 id="cart-title">سلة التسوق</h2>
              <button type="button" onClick={() => setCartOpen(false)} aria-label="إغلاق">×</button>
            </div>
            {cartCount === 0 ? (
              <div className="empty-cart"><span>ن</span><p>سلتك تنتظر لحظة جميلة.</p></div>
            ) : (
              <div className="cart-items">
                {products.filter((product) => cart[product.id]).map((product) => (
                  <article key={product.id}>
                    <div className={`cart-thumb ${product.color}`}><img src={product.image} alt="" /></div>
                    <div><h3>{product.name}</h3><p>{formatPrice(product.price)}</p></div>
                    <div className="quantity">
                      <button type="button" onClick={() => setCart((current) => ({ ...current, [product.id]: Math.max(0, (current[product.id] || 0) - 1) }))}>−</button>
                      <span>{cart[product.id]}</span>
                      <button type="button" onClick={() => addToCart(product.id)}>+</button>
                    </div>
                  </article>
                ))}
              </div>
            )}
            {cartCount > 0 && (
              <div className="cart-footer">
                <div><span>المجموع التجريبي</span><strong>{formatPrice(cartTotal)}</strong></div>
                <button type="button" className="button button-primary" onClick={() => { setCartOpen(false); document.querySelector('#quote')?.scrollIntoView({ behavior: 'smooth' }) }}>استفسر عن الطلب</button>
                <small className="prototype-note">معاينة تجريبية: لا يتم تحصيل دفعة أو إرسال طلب حقيقي.</small>
              </div>
            )}
            <p className="local-cart-note">يُحفظ محتوى هذه السلة على هذا الجهاز للمعاينة فقط.</p>
          </aside>
        </>
      )}
      {quickView && (
        <div className="quick-view-backdrop" role="presentation" onClick={() => setQuickView(null)}>
          <section className="quick-view-dialog" role="dialog" aria-modal="true" aria-labelledby="quick-view-title" onClick={(event) => event.stopPropagation()}>
            <button type="button" className="quick-view-close" onClick={() => setQuickView(null)} aria-label="إغلاق التفاصيل">×</button>
            <img src={quickView.image} alt={quickView.name} />
            <div className="quick-view-details">
              <p>{quickView.category}</p>
              <h2 id="quick-view-title">{quickView.name}</h2>
              <strong>{formatPrice(quickView.price)}</strong>
              <span>صورة وسعر تجريبيان للمعاينة؛ يُرجى تأكيد التوفر والتفاصيل عند اعتماد المتجر.</span>
              <button type="button" className="button button-primary" onClick={() => { addToCart(quickView.id); setQuickView(null) }}>أضف للسلة التجريبية <b>+</b></button>
            </div>
          </section>
        </div>
      )}
      {cartMessage && <div className="toast" role="status">{cartMessage}</div>}
    </div>
  )
}

function App() {
  if (window.location.pathname === '/admin' || window.location.pathname.startsWith('/admin/')) {
    return <AdminDashboard />
  }
  return <StorefrontApp />
}

export default App

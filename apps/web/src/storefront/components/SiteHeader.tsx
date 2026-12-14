import type { RefObject } from 'react'

interface SiteHeaderProps {
  catalogMode: 'demo' | 'live'
  menuOpen: boolean
  onToggleMenu: () => void
  onCloseMenu: () => void
  searchOpen: boolean
  onToggleSearch: () => void
  cartCount: number
  onOpenCart: () => void
  cartTriggerRef: RefObject<HTMLButtonElement | null>
}

export function SiteHeader({
  catalogMode,
  menuOpen,
  onToggleMenu,
  onCloseMenu,
  searchOpen,
  onToggleSearch,
  cartCount,
  onOpenCart,
  cartTriggerRef,
}: SiteHeaderProps) {
  return (
    <>
      <div className="announcement">
        <span>
          {catalogMode === 'live'
            ? 'متجر زهور وخدمات تنسيق في دبي'
            : 'تصوّر أولي لمتجر زهور وخدمات تنسيق في دبي'}
        </span>
        <span>
          {catalogMode === 'live'
            ? 'الاستفسارات تُحفظ في النظام · الدفع غير متاح'
            : 'البيانات تجريبية · لا تُرسل طلبات حقيقية'}
        </span>
      </div>

      <header className="topbar">
        <a className="brand" href="#top" onClick={onCloseMenu} aria-label="زهور نوفا - الرئيسية">
          <span className="brand-mark">ن</span>
          <span>
            <strong>زهور نوفا</strong>
            <small>Flowers &amp; Landscape</small>
          </span>
        </a>

        <nav className={menuOpen ? 'nav nav-open' : 'nav'} aria-label="التنقل الرئيسي">
          <a href="#shop" onClick={onCloseMenu}>تسوق الورد</a>
          <a href="#landscape" onClick={onCloseMenu}>تنسيق الحدائق</a>
          <a href="#branches" onClick={onCloseMenu}>فروع نوفا</a>
          <a href="#about" onClick={onCloseMenu}>عن نوفا</a>
        </nav>

        <div className="header-actions">
          <a className="header-phone" href="#quote">تواصل معنا</a>
          <button
            className="search-toggle"
            type="button"
            aria-label={searchOpen ? 'إغلاق البحث' : 'البحث عن ورد'}
            aria-expanded={searchOpen}
            onClick={onToggleSearch}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="10.8" cy="10.8" r="6.3" />
              <path d="m16 16 4.5 4.5" />
            </svg>
          </button>
          <button
            ref={cartTriggerRef}
            className="cart-button"
            type="button"
            onClick={onOpenCart}
            aria-label={`السلة ${cartCount} عناصر`}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 4h2l2.4 10.2h9.8l2-7H6M9 20h.01M17 20h.01" />
            </svg>
            <span>{cartCount}</span>
          </button>
          <button
            className="menu-button"
            type="button"
            aria-label={menuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            aria-expanded={menuOpen}
            onClick={onToggleMenu}
          >
            <span /><span />
          </button>
        </div>
      </header>
    </>
  )
}

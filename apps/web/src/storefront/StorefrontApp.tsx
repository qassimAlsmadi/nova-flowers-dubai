import { useEffect, useRef, useState } from 'react'
import type { Product } from '@nova/shared'
import { BranchesSection } from './components/BranchesSection'
import { CartDrawer } from './components/CartDrawer'
import { Hero } from './components/Hero'
import { InquirySection } from './components/InquirySection'
import { LandscapeSection } from './components/LandscapeSection'
import { OccasionsSection } from './components/OccasionsSection'
import { PromiseStrip } from './components/PromiseStrip'
import { QuickViewDialog } from './components/QuickViewDialog'
import { ServicesSection } from './components/ServicesSection'
import { ShopSection } from './components/ShopSection'
import { SiteFooter } from './components/SiteFooter'
import { SiteHeader } from './components/SiteHeader'
import { useCatalog } from './hooks/useCatalog'
import { useCart } from './hooks/useCart'
import { useDialogBehavior } from './hooks/useDialogBehavior'
import { useFavorites } from './hooks/useFavorites'
import './storefront.css'

function scrollToQuote() {
  document.querySelector('#quote')?.scrollIntoView({ behavior: 'smooth' })
}

export function StorefrontApp() {
  const { products, mode, error: catalogError, synced } = useCatalog()
  const { cart, count, total, add, removeOne, keepAvailable: keepCartAvailable } = useCart(products)
  const { favorites, toggle: toggleFavorite, keepAvailable: keepFavoritesAvailable } = useFavorites()

  const [menuOpen, setMenuOpen] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const [activeCategory, setActiveCategory] = useState('الكل')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [quickView, setQuickView] = useState<Product | null>(null)
  const [inquiryType, setInquiryType] = useState('')
  const [inquiryDetails, setInquiryDetails] = useState('')
  const [cartMessage, setCartMessage] = useState('')

  const cartTriggerRef = useRef<HTMLButtonElement>(null)
  const quickViewTriggerRef = useRef<HTMLButtonElement>(null)

  useDialogBehavior({
    open: cartOpen,
    onClose: () => setCartOpen(false),
    initialFocusSelector: '.cart-heading button',
    returnFocusRef: cartTriggerRef,
  })
  useDialogBehavior({
    open: quickView !== null,
    onClose: () => setQuickView(null),
    initialFocusSelector: '.quick-view-close',
    returnFocusRef: quickViewTriggerRef,
  })

  useEffect(() => {
    if (!synced || mode !== 'live') return
    keepCartAvailable(products)
    keepFavoritesAvailable(products)
  }, [synced, mode, products, keepCartAvailable, keepFavoritesAvailable])

  useEffect(() => {
    if (!cartMessage) return
    const timeout = window.setTimeout(() => setCartMessage(''), 2600)
    return () => window.clearTimeout(timeout)
  }, [cartMessage])

  const addToCart = (id: number | string) => {
    add(id)
    const addedProduct = products.find((product) => String(product.id) === String(id))
    if (addedProduct) setCartMessage(`أُضيفت ${addedProduct.name} إلى سلتك`)
  }

  const openQuickView = (product: Product, trigger: HTMLButtonElement) => {
    quickViewTriggerRef.current = trigger
    setQuickView(product)
  }

  const requestOrderFromCart = (details: string) => {
    setInquiryType('استفسار عن طلب متجر')
    setInquiryDetails(details)
    setCartOpen(false)
    scrollToQuote()
  }

  return (
    <div className="site-shell" dir="rtl">
      <SiteHeader
        catalogMode={mode}
        menuOpen={menuOpen}
        onToggleMenu={() => setMenuOpen((open) => !open)}
        onCloseMenu={() => setMenuOpen(false)}
        searchOpen={searchOpen}
        onToggleSearch={() => setSearchOpen((open) => !open)}
        cartCount={count}
        onOpenCart={() => setCartOpen(true)}
        cartTriggerRef={cartTriggerRef}
      />

      <main>
        <Hero />
        <PromiseStrip />
        <ShopSection
          products={products}
          mode={mode}
          error={catalogError}
          activeCategory={activeCategory}
          onCategoryChange={setActiveCategory}
          favoritesOnly={favoritesOnly}
          onToggleFavoritesOnly={() => setFavoritesOnly((active) => !active)}
          favorites={favorites}
          onToggleFavorite={toggleFavorite}
          searchOpen={searchOpen}
          searchQuery={searchQuery}
          onSearchQueryChange={setSearchQuery}
          onCloseSearch={() => { setSearchQuery(''); setSearchOpen(false) }}
          onAddToCart={addToCart}
          onQuickView={openQuickView}
        />
        <OccasionsSection onSelect={(occasion) => {
          setInquiryType(`باقة ${occasion}`)
          scrollToQuote()
        }} />
        <LandscapeSection />
        <ServicesSection onSelect={setInquiryType} />
        <BranchesSection />
        <InquirySection
          inquiryType={inquiryType}
          onInquiryTypeChange={setInquiryType}
          details={inquiryDetails}
          onDetailsChange={setInquiryDetails}
        />
      </main>

      <SiteFooter />

      {cartOpen && (
        <CartDrawer
          products={products}
          cart={cart}
          count={count}
          total={total}
          mode={mode}
          onClose={() => setCartOpen(false)}
          onAdd={addToCart}
          onRemoveOne={removeOne}
          onRequestOrder={requestOrderFromCart}
        />
      )}

      {quickView && (
        <QuickViewDialog
          product={quickView}
          mode={mode}
          onClose={() => setQuickView(null)}
          onAdd={addToCart}
        />
      )}

      {cartMessage && <div className="toast" role="status">{cartMessage}</div>}
    </div>
  )
}

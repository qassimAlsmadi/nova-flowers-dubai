import { PRODUCT_CATEGORIES, formatAED } from '@nova/shared'
import type { Product } from '@nova/shared'
import { useScrollReveal } from '../hooks/useScrollReveal'

interface ShopSectionProps {
  products: Product[]
  mode: 'demo' | 'live'
  error: string
  activeCategory: string
  onCategoryChange: (category: string) => void
  favoritesOnly: boolean
  onToggleFavoritesOnly: () => void
  favorites: Set<string>
  onToggleFavorite: (id: number | string) => void
  searchOpen: boolean
  searchQuery: string
  onSearchQueryChange: (query: string) => void
  onCloseSearch: () => void
  onAddToCart: (id: number | string) => void
  onQuickView: (product: Product, trigger: HTMLButtonElement) => void
}

export function ShopSection({
  products,
  mode,
  error,
  activeCategory,
  onCategoryChange,
  favoritesOnly,
  onToggleFavoritesOnly,
  favorites,
  onToggleFavorite,
  searchOpen,
  searchQuery,
  onSearchQueryChange,
  onCloseSearch,
  onAddToCart,
  onQuickView,
}: ShopSectionProps) {
  const filteredProducts = products.filter((product) => {
    const categoryMatches = activeCategory === 'الكل' || product.category === activeCategory
    const query = searchQuery.trim().toLocaleLowerCase('ar')
    const searchMatches =
      !query || `${product.name} ${product.category}`.toLocaleLowerCase('ar').includes(query)
    const favoriteMatches = !favoritesOnly || favorites.has(String(product.id))
    return categoryMatches && searchMatches && favoriteMatches
  })

  useScrollReveal(`${activeCategory}|${favoritesOnly}|${searchQuery}|${filteredProducts.length}`)

  return (
    <section className="shop-section" id="shop">
      <div className="section-heading reveal">
        <div>
          <p className="eyebrow">
            <span /> {mode === 'live' ? 'منتجات المتجر · الأسعار بالدرهم' : 'تشكيلة تجريبية · الأسعار بالدرهم'}
          </p>
          <h2>تسوق الورد والنباتات</h2>
        </div>
        <div className="category-tabs" role="tablist" aria-label="تصنيفات المنتجات">
          {['الكل', ...PRODUCT_CATEGORIES].map((category) => (
            <button
              type="button"
              role="tab"
              aria-selected={activeCategory === category}
              className={activeCategory === category ? 'active' : ''}
              onClick={() => onCategoryChange(category)}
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
        onClick={onToggleFavoritesOnly}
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
            onChange={(event) => onSearchQueryChange(event.target.value)}
            placeholder="مثال: باقة، ورد موسمي..."
          />
          <button type="button" onClick={onCloseSearch}>إغلاق</button>
        </div>
      )}

      {error && <p className="empty-results" role="alert">{error}</p>}
      <div className="product-grid">
        {filteredProducts.map((product) => {
          const isFavorite = favorites.has(String(product.id))
          return (
            <article className="product-card reveal" key={product.id}>
              <div className="product-image">
                {product.label && <span className="product-label">{product.label}</span>}
                <img src={product.image} alt={product.name} loading="lazy" />
                <button
                  type="button"
                  className={isFavorite ? 'wishlist-button is-favorite' : 'wishlist-button'}
                  aria-label={isFavorite ? `إزالة ${product.name} من المفضلة` : `أضف ${product.name} للمفضلة`}
                  aria-pressed={isFavorite}
                  onClick={() => onToggleFavorite(product.id)}
                >
                  {isFavorite ? '♥' : '♡'}
                </button>
                <button
                  type="button"
                  className="quick-view"
                  onClick={(event) => onQuickView(product, event.currentTarget)}
                >
                  نظرة سريعة
                </button>
                <button
                  type="button"
                  className="quick-add"
                  onClick={() => onAddToCart(product.id)}
                  aria-label={`أضف ${product.name} للسلة`}
                >
                  <span>أضف للسلة</span> <b>+</b>
                </button>
              </div>
              <div className="product-info">
                <div>
                  <p>{product.category}</p>
                  <h3>{product.name}</h3>
                </div>
                <div className="price">
                  {product.oldPrice && <del>{formatAED(product.oldPrice)}</del>}
                  <strong>{formatAED(product.price)}</strong>
                </div>
              </div>
            </article>
          )
        })}
      </div>
      {filteredProducts.length === 0 && (
        <p className="empty-results" role="status">
          {favoritesOnly && favorites.size === 0
            ? 'ما أضفت أي منتج للمفضلة بعد.'
            : 'ما لقينا زهور تطابق اختياراتك. جرب تغيير البحث أو التصنيف.'}
        </p>
      )}
    </section>
  )
}

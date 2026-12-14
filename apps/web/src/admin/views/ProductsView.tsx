import { useState } from 'react'
import type { AdminProduct } from '@nova/shared'
import { Feedback } from '../components/Feedback'
import { useAdminMutation } from '../hooks/useAdminMutation'
import { useAdminResource } from '../hooks/useAdminResource'
import { formatCents } from '../lib/format'

interface ProductsViewProps {
  csrfToken: string
  refreshKey: number
  onMutated: () => void
}

export function ProductsView({ csrfToken, refreshKey, onMutated }: ProductsViewProps) {
  const [formOpen, setFormOpen] = useState(false)
  const { notice, error, mutate } = useAdminMutation(csrfToken, onMutated)
  const products = useAdminResource<{ products: AdminProduct[] }>(
    '/api/v1/admin/products',
    refreshKey,
  )

  return (
    <div className="admin-panel data-panel">
      <div className="data-panel-head">
        <div>
          <h3>كتالوج المنتجات</h3>
          <p>الأسعار بوحدة الفلس (1 درهم = 100 فلس).</p>
        </div>
        <button
          className="admin-button admin-button-dark"
          type="button"
          onClick={() => setFormOpen((open) => !open)}
        >
          {formOpen ? 'إغلاق النموذج' : 'إضافة منتج'}
        </button>
      </div>

      <Feedback error={error} notice={notice} />

      {formOpen && (
        <form
          className="product-create-form"
          onSubmit={(event) => {
            event.preventDefault()
            const form = new FormData(event.currentTarget)
            void mutate('/api/v1/admin/products', 'POST', {
              sku: form.get('sku'),
              name: form.get('name'),
              category: form.get('category'),
              priceCents: Math.round(Number(form.get('price')) * 100),
              quantity: Number(form.get('quantity')),
              lowStockThreshold: Number(form.get('threshold')),
              image: '',
            }).then((saved) => {
              if (saved) setFormOpen(false)
            })
          }}
        >
          <label>رمز SKU<input name="sku" required maxLength={40} /></label>
          <label>اسم المنتج<input name="name" required maxLength={120} /></label>
          <label>التصنيف<input name="category" required maxLength={80} /></label>
          <label>السعر (درهم)<input name="price" type="number" min="0" step="0.01" required /></label>
          <label>الكمية<input name="quantity" type="number" min="0" step="1" defaultValue="0" required /></label>
          <label>حد التنبيه<input name="threshold" type="number" min="0" step="1" defaultValue="5" required /></label>
          <button className="admin-button admin-button-dark" type="submit">حفظ المنتج</button>
        </form>
      )}

      {products.error ? (
        <p className="resource-message">{products.error}</p>
      ) : products.loading ? (
        <p className="resource-message">جارٍ تحميل المنتجات…</p>
      ) : (
        <div className="products-preview">
          {products.data?.products.map((product) => (
            <article className="product-preview-row" key={product.id}>
              <span className="product-swatch"><span>✿</span></span>
              <div className="stock-name">
                <strong>{product.name}</strong>
                <small>{product.sku} · {product.category}</small>
              </div>
              <strong>{formatCents(product.priceCents)}</strong>
              <span className={`order-status ${product.active ? 'delivered' : 'preparing'}`}>
                {product.active ? 'نشط' : 'مخفي'}
              </span>
              <button
                type="button"
                className="admin-button admin-button-outline"
                onClick={() => void mutate(`/api/v1/admin/products/${product.id}`, 'PATCH', {
                  active: !product.active,
                })}
              >
                {product.active ? 'إخفاء' : 'تفعيل'}
              </button>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

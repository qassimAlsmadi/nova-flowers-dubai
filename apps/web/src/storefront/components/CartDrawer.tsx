import { formatAED } from '@nova/shared'
import type { Product } from '@nova/shared'

interface CartDrawerProps {
  products: Product[]
  cart: Record<string, number>
  count: number
  total: number
  mode: 'demo' | 'live'
  onClose: () => void
  onAdd: (id: number | string) => void
  onRemoveOne: (id: number | string) => void
  onRequestOrder: (details: string) => void
}

export function CartDrawer({
  products,
  cart,
  count,
  total,
  mode,
  onClose,
  onAdd,
  onRemoveOne,
  onRequestOrder,
}: CartDrawerProps) {
  const items = products.filter((product) => cart[String(product.id)])

  function requestOrder() {
    const lines = items.map((product) =>
      `${product.name} × ${cart[String(product.id)]} — ${formatAED(product.price * cart[String(product.id)])}`,
    )
    const details = [
      ...lines,
      `المجموع التقديري: ${formatAED(total)}`,
      'يرجى التواصل لتأكيد التوفر والسعر والتوصيل.',
    ].join('\n')
    onRequestOrder(details)
  }

  return (
    <>
      <button className="cart-backdrop" type="button" aria-label="إغلاق السلة" onClick={onClose} />
      <aside className="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="cart-title">
        <div className="cart-heading">
          <h2 id="cart-title">سلة التسوق</h2>
          <button type="button" onClick={onClose} aria-label="إغلاق">×</button>
        </div>
        {count === 0 ? (
          <div className="empty-cart"><span>ن</span><p>سلتك تنتظر لحظة جميلة.</p></div>
        ) : (
          <div className="cart-items">
            {items.map((product) => (
              <article key={product.id}>
                <div className={`cart-thumb ${product.color}`}>
                  <img src={product.image} alt="" />
                </div>
                <div><h3>{product.name}</h3><p>{formatAED(product.price)}</p></div>
                <div className="quantity">
                  <button type="button" onClick={() => onRemoveOne(product.id)}>−</button>
                  <span>{cart[String(product.id)]}</span>
                  <button type="button" onClick={() => onAdd(product.id)}>+</button>
                </div>
              </article>
            ))}
          </div>
        )}
        {count > 0 && (
          <div className="cart-footer">
            <div>
              <span>{mode === 'live' ? 'المجموع التقديري' : 'المجموع التجريبي'}</span>
              <strong>{formatAED(total)}</strong>
            </div>
            <button type="button" className="button button-primary" onClick={requestOrder}>
              أرسل استفسار الطلب
            </button>
            <small className="prototype-note">
              {mode === 'live'
                ? 'لا يتم تحصيل دفعة؛ أرسل استفساراً لتأكيد التوفر والتفاصيل.'
                : 'معاينة تجريبية: لا يتم تحصيل دفعة أو إرسال طلب حقيقي.'}
            </small>
          </div>
        )}
        <p className="local-cart-note">يُحفظ محتوى هذه السلة على هذا الجهاز للمعاينة فقط.</p>
      </aside>
    </>
  )
}

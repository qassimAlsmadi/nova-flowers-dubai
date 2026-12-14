import { formatAED } from '@nova/shared'
import type { Product } from '@nova/shared'

interface QuickViewDialogProps {
  product: Product
  mode: 'demo' | 'live'
  onClose: () => void
  onAdd: (id: number | string) => void
}

export function QuickViewDialog({ product, mode, onClose, onAdd }: QuickViewDialogProps) {
  return (
    <div className="quick-view-backdrop" role="presentation" onClick={onClose}>
      <section
        className="quick-view-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-view-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="quick-view-close"
          onClick={onClose}
          aria-label="إغلاق التفاصيل"
        >
          ×
        </button>
        <img src={product.image} alt={product.name} />
        <div className="quick-view-details">
          <p>{product.category}</p>
          <h2 id="quick-view-title">{product.name}</h2>
          <strong>{formatAED(product.price)}</strong>
          <span>
            {mode === 'live'
              ? 'السعر من كتالوج المتجر؛ أرسل استفساراً لتأكيد التوفر والتوصيل.'
              : 'صورة وسعر تجريبيان للمعاينة؛ يُرجى تأكيد التوفر والتفاصيل عند اعتماد المتجر.'}
          </span>
          <button
            type="button"
            className="button button-primary"
            onClick={() => { onAdd(product.id); onClose() }}
          >
            {mode === 'live' ? 'أضف إلى السلة' : 'أضف للسلة التجريبية'} <b>+</b>
          </button>
        </div>
      </section>
    </div>
  )
}

import type { AdminProduct } from '@nova/shared'

export function StockList({ products }: { products: AdminProduct[] }) {
  return (
    <div className="stock-list">
      {products.map((item) => (
        <div className="stock-row" key={item.sku}>
          <span className={`stock-dot ${item.quantity === 0 ? 'out' : ''}`} />
          <div className="stock-name">
            <strong>{item.name}</strong>
            <small>{item.sku}</small>
          </div>
          <div className="stock-level">
            <strong>{item.quantity} <small>متبقي</small></strong>
            <span>
              <i style={{ width: `${Math.min(100, (item.quantity / Math.max(1, item.lowStockThreshold)) * 100)}%` }} />
            </span>
          </div>
          <span className={`stock-state ${item.quantity === 0 ? 'out' : ''}`}>
            {item.quantity === 0 ? 'نفد المخزون' : 'مخزون منخفض'}
          </span>
        </div>
      ))}
    </div>
  )
}

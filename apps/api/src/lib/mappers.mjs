export function mapProduct(row) {
  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    category: row.category,
    priceCents: row.price_cents,
    image: row.image,
    active: row.active,
    quantity: row.quantity,
    lowStockThreshold: row.low_stock_threshold,
    updatedAt: row.updated_at,
  }
}

export function mapCatalogProduct(row) {
  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    category: row.category,
    priceCents: row.price_cents,
    image: row.image,
    quantity: row.quantity,
  }
}

export function mapOrder(row) {
  return {
    id: row.id,
    orderNumber: row.order_number,
    customer: row.customer_name,
    phone: row.customer_phone,
    items: row.items,
    totalCents: row.total_cents,
    status: row.status,
    paymentStatus: row.payment_status,
    deliveryStatus: row.delivery_status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

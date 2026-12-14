CREATE TABLE IF NOT EXISTS order_items (
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  line_number INTEGER NOT NULL CHECK (line_number > 0),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
  PRIMARY KEY (order_id, line_number)
);

CREATE INDEX IF NOT EXISTS order_items_product_id_idx ON order_items (product_id);
DROP INDEX IF EXISTS orders_status_idx;

INSERT INTO order_items (
  order_id, line_number, product_id, sku, name, quantity, unit_price_cents
)
SELECT
  o.id,
  item.ordinality::INTEGER,
  (item.value->>'productId')::UUID,
  item.value->>'sku',
  item.value->>'name',
  (item.value->>'quantity')::INTEGER,
  (item.value->>'unitPriceCents')::INTEGER
FROM orders o
CROSS JOIN LATERAL jsonb_array_elements(o.items) WITH ORDINALITY AS item(value, ordinality)
ON CONFLICT (order_id, line_number) DO NOTHING;

ALTER TABLE orders ALTER COLUMN items DROP NOT NULL;

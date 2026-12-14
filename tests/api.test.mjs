import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { randomUUID } from 'node:crypto'
import { Pool } from 'pg'
import { API_HEALTH_RESPONSE, API_ROUTES } from '@nova/shared'
import { createApiServer } from '../apps/api/src/app.mjs'
import { initializeApiDatabase } from '../apps/api/src/db.mjs'

const databaseUrl = process.env.DATABASE_URL
const adminEmail = process.env.ADMIN_EMAIL ?? 'admin@example.test'
const adminPassword = process.env.ADMIN_PASSWORD ?? 'ci-test-password-with-sufficient-length'
const webOrigin = process.env.WEB_ORIGIN ?? 'http://127.0.0.1:4173'
const productId = randomUUID()
let pool
let server
let baseUrl
let testTime = Date.now()

if (!databaseUrl) {
  test('PostgreSQL API integration suite requires DATABASE_URL', { skip: true }, () => {})
} else {
  pool = new Pool({ connectionString: databaseUrl })

  before(async () => {
    await initializeApiDatabase(pool)
    await pool.query('TRUNCATE inventory_movements, orders, inquiries, customers, products, admin_sessions CASCADE')
    await pool.query(
      `INSERT INTO products (id, sku, name, category, price_cents, quantity, low_stock_threshold)
       VALUES ($1, 'TEST-ROSE-01', 'باقة اختبار', 'باقات', 12500, 5, 2)`,
      [productId],
    )
    server = createApiServer({ pool, adminEmail, adminPassword, webOrigin, secureCookies: false, clock: () => testTime })
    await new Promise((resolve, reject) => {
      server.once('error', reject)
      server.listen(0, '127.0.0.1', resolve)
    })
    const address = server.address()
    assert.ok(address && typeof address === 'object')
    baseUrl = `http://127.0.0.1:${address.port}`
  })

  after(async () => {
    if (server?.listening) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
    if (pool) await pool.end()
  })

  async function login() {
    testTime = (Math.floor(testTime / 30000) + 2) * 30000
    const response = await fetch(`${baseUrl}/api/v1/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: webOrigin },
      body: JSON.stringify({ email: adminEmail, password: adminPassword }),
    })
    assert.equal(response.status, 200)
    const data = await response.json()
    const cookie = response.headers.get('set-cookie')?.split(';')[0]
    assert.ok(cookie)
    return { cookie, csrfToken: data.csrfToken }
  }

  async function adminRequest(path, { method = 'GET', body, session, csrfToken } = {}) {
    const auth = session ?? await login()
    const headers = { Cookie: auth.cookie, Origin: webOrigin }
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    if (csrfToken ?? auth.csrfToken) headers['X-CSRF-Token'] = csrfToken ?? auth.csrfToken
    return fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  }

  test('startup migration backfills legacy JSON order items', async () => {
    const customerId = randomUUID()
    const orderId = randomUUID()
    const item = {
      productId,
      sku: 'TEST-ROSE-01',
      name: 'باقة تاريخية',
      quantity: 3,
      unitPriceCents: 12500,
    }
    await pool.query(
      'INSERT INTO customers (id, name, phone, privacy_consent_at) VALUES ($1, $2, $3, NOW())',
      [customerId, 'عميل ترحيل', `+97150${randomUUID().replaceAll('-', '').slice(0, 7)}`],
    )
    await pool.query(
      `INSERT INTO orders (id, order_number, customer_id, items, total_cents, status)
       VALUES ($1, $2, $3, $4::jsonb, $5, 'new')`,
      [orderId, `NV-${randomUUID().slice(0, 8)}`, customerId, JSON.stringify([item]), 37500],
    )
    await pool.query('DELETE FROM schema_migrations WHERE version = 1')
    await initializeApiDatabase(pool)

    const migrated = await pool.query(
      `SELECT product_id, sku, name, quantity, unit_price_cents
       FROM order_items WHERE order_id = $1`,
      [orderId],
    )
    assert.deepEqual(migrated.rows, [{
      product_id: productId,
      sku: item.sku,
      name: item.name,
      quantity: item.quantity,
      unit_price_cents: item.unitPriceCents,
    }])
    await pool.query('DELETE FROM orders WHERE id = $1', [orderId])
    await pool.query('DELETE FROM customers WHERE id = $1', [customerId])
  })

  test('health and public catalog use persistent PostgreSQL data with security headers', async () => {
    const health = await fetch(`${baseUrl}${API_ROUTES.health}`)
    assert.equal(health.status, 200)
    assert.deepEqual(await health.json(), { ...API_HEALTH_RESPONSE, database: 'connected' })
    assert.equal(health.headers.get('cache-control'), 'no-store')
    assert.equal(health.headers.get('x-content-type-options'), 'nosniff')
    assert.equal(health.headers.get('x-frame-options'), 'DENY')

    const catalog = await fetch(`${baseUrl}${API_ROUTES.catalog}`)
    const result = await catalog.json()
    assert.equal(result.mode, 'live')
    assert.deepEqual(result.products.map(({ id }) => id), [productId])
    assert.equal(result.products[0].quantity, 5)
  })

  test('admin routes require authentication and browser-origin allowlisting', async () => {
    const unauthorized = await fetch(`${baseUrl}/api/v1/admin/orders`)
    assert.equal(unauthorized.status, 401)
    assert.equal((await unauthorized.json()).error.code, 'unauthorized')

    const forbiddenOrigin = await fetch(`${baseUrl}/api/v1/admin/session`, { headers: { Origin: 'https://untrusted.example' } })
    assert.equal(forbiddenOrigin.status, 403)
    assert.equal((await forbiddenOrigin.json()).error.code, 'origin_forbidden')
  })

  test('login rejects invalid credentials, sets an HttpOnly session, and CSRF protects writes', async () => {
    const invalid = await fetch(`${baseUrl}/api/v1/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: webOrigin },
      body: JSON.stringify({ email: adminEmail, password: 'wrong-password' }),
    })
    assert.equal(invalid.status, 401)
    assert.equal((await invalid.json()).error.code, 'invalid_credentials')

    const session = await login()
    const restored = await fetch(`${baseUrl}/api/v1/admin/session`, { headers: { Cookie: session.cookie, Origin: webOrigin } })
    assert.equal(restored.status, 200)
    session.csrfToken = (await restored.json()).csrfToken

    const csrfDenied = await adminRequest('/api/v1/admin/products', {
      method: 'POST',
      session,
      csrfToken: 'invalid-csrf-token',
      body: { sku: 'DENIED', name: 'رفض', category: 'باقات', priceCents: 100, quantity: 1, lowStockThreshold: 0 },
    })
    assert.equal(csrfDenied.status, 403)

    const logout = await adminRequest('/api/v1/admin/logout', { method: 'POST', session })
    assert.equal(logout.status, 200)
    const afterLogout = await fetch(`${baseUrl}/api/v1/admin/orders`, { headers: { Cookie: session.cookie } })
    assert.equal(afterLogout.status, 401)
  })

  test('public inquiry requires consent and stores customer contact details', async () => {
    const invalid = await fetch(`${baseUrl}/api/v1/inquiries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customerName: 'ليلى', phone: '+971501234567', topic: 'حديقة', message: 'طلب معاينة' }),
    })
    assert.equal(invalid.status, 422)

    const response = await fetch(`${baseUrl}/api/v1/inquiries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customerName: 'ليلى', phone: '+971501234567', topic: 'حديقة', message: 'طلب معاينة', privacyConsent: true }),
    })
    assert.equal(response.status, 201)
    assert.equal((await response.json()).inquiry.status, 'new')

    const result = await adminRequest('/api/v1/admin/inquiries')
    assert.equal(result.status, 200)
    const inquiries = await result.json()
    assert.equal(inquiries.inquiries[0].customer_phone, '+971501234567')
    assert.equal(inquiries.inquiries[0].topic, 'حديقة')
  })

  test('order requests recalculate prices server-side and require privacy consent', async () => {
    const denied = await fetch(`${baseUrl}/api/v1/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customerName: 'مها', phone: '+971501234567', items: [{ productId, quantity: 1 }] }),
    })
    assert.equal(denied.status, 422)

    const response = await fetch(`${baseUrl}/api/v1/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'مها',
        phone: '+971501234567',
        privacyConsent: true,
        items: [{ productId, quantity: 2, unitPriceCents: 1 }],
      }),
    })
    assert.equal(response.status, 201)
    const { order } = await response.json()
    assert.equal(order.total_cents, 25000)
    assert.equal(order.payment_status, 'not_configured')
    assert.equal(order.items[0].unitPriceCents, 12500)
    assert.equal((await pool.query('SELECT quantity FROM products WHERE id = $1', [productId])).rows[0].quantity, 5)
    const persistedItems = await pool.query(
      'SELECT product_id, sku, name, quantity, unit_price_cents FROM order_items WHERE order_id = $1',
      [order.id],
    )
    assert.deepEqual(persistedItems.rows, [{
      product_id: productId,
      sku: 'TEST-ROSE-01',
      name: 'باقة اختبار',
      quantity: 2,
      unit_price_cents: 12500,
    }])
    assert.equal((await pool.query('SELECT items FROM orders WHERE id = $1', [order.id])).rows[0].items, null)
    await initializeApiDatabase(pool)
    assert.equal(
      (await pool.query('SELECT COUNT(*)::int AS count FROM order_items WHERE order_id = $1', [order.id])).rows[0].count,
      1,
    )
  })

  test('product validation, inventory ledger, and insufficient-stock rollback are enforced', async () => {
    const session = await login()
    const invalid = await adminRequest('/api/v1/admin/products', {
      method: 'POST',
      session,
      body: { sku: 'BROKEN', name: 'Broken', category: 'Test', priceCents: -1, quantity: 1, lowStockThreshold: 0 },
    })
    assert.equal(invalid.status, 422)

    const created = await adminRequest('/api/v1/admin/products', {
      method: 'POST',
      session,
      body: { sku: 'TEST-NEW-02', name: 'منتج جديد', category: 'باقات', priceCents: 7500, quantity: 1, lowStockThreshold: 1 },
    })
    assert.equal(created.status, 201)
    const product = (await created.json()).product
    const adjusted = await adminRequest(`/api/v1/admin/inventory/${product.id}/adjust`, {
      method: 'POST',
      session,
      body: { delta: -1, reason: 'فحص حجز' },
    })
    assert.equal(adjusted.status, 200)
    assert.equal((await adjusted.json()).product.quantity, 0)

    const rejectedAdjustment = await adminRequest(`/api/v1/admin/inventory/${product.id}/adjust`, {
      method: 'POST',
      session,
      body: { delta: -1, reason: 'يجب أن يفشل' },
    })
    assert.equal(rejectedAdjustment.status, 409)
    assert.equal((await pool.query('SELECT quantity FROM products WHERE id = $1', [product.id])).rows[0].quantity, 0)
    assert.equal((await pool.query('SELECT COUNT(*)::int AS count FROM inventory_movements WHERE product_id = $1', [product.id])).rows[0].count, 1)
  })

  test('Excel product import upserts validated rows', async () => {
    const session = await login()
    const imported = await adminRequest('/api/v1/admin/products/import', {
      method: 'POST',
      session,
      body: {
        products: [
          {
            sku: 'TEST-ROSE-01',
            name: 'باقة مستوردة',
            category: 'باقات',
            priceCents: 9900,
            quantity: 8,
            lowStockThreshold: 2,
            active: true,
          },
          {
            sku: 'TEST-IMPORT-02',
            name: 'نبتة مستوردة',
            category: 'نباتات داخلية',
            priceCents: 4500,
            quantity: 4,
            lowStockThreshold: 1,
            active: true,
          },
        ],
      },
    })
    assert.equal(imported.status, 200)
    assert.equal((await imported.json()).imported, 2)
    const result = await pool.query(
      `SELECT sku, name, price_cents, quantity FROM products
       WHERE sku IN ('TEST-ROSE-01', 'TEST-IMPORT-02') ORDER BY sku`,
    )
    assert.deepEqual(result.rows, [
      { sku: 'TEST-IMPORT-02', name: 'نبتة مستوردة', price_cents: 4500, quantity: 4 },
      { sku: 'TEST-ROSE-01', name: 'باقة مستوردة', price_cents: 9900, quantity: 8 },
    ])
    await pool.query(
      `UPDATE products SET name = 'باقة اختبار', price_cents = 12500, quantity = 5,
       low_stock_threshold = 2, active = TRUE, image = '', updated_at = NOW()
       WHERE sku = 'TEST-ROSE-01'`,
    )
  })

  test('order transitions reserve and restore inventory exactly once', async () => {
    const session = await login()
    const create = await fetch(`${baseUrl}/api/v1/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customerName: 'جود', phone: '+971509876543', privacyConsent: true, items: [{ productId, quantity: 2 }] }),
    })
    assert.equal(create.status, 201)
    const { order: createdOrder } = await create.json()

    const start = await adminRequest(`/api/v1/admin/orders/${createdOrder.id}`, { method: 'PATCH', session, body: { status: 'preparing' } })
    assert.equal(start.status, 200)
    assert.equal((await pool.query('SELECT quantity FROM products WHERE id = $1', [productId])).rows[0].quantity, 3)

    const invalidTransition = await adminRequest(`/api/v1/admin/orders/${createdOrder.id}`, { method: 'PATCH', session, body: { status: 'delivered' } })
    assert.equal(invalidTransition.status, 409)

    const cancel = await adminRequest(`/api/v1/admin/orders/${createdOrder.id}`, { method: 'PATCH', session, body: { status: 'cancelled' } })
    assert.equal(cancel.status, 200)
    assert.equal((await pool.query('SELECT quantity FROM products WHERE id = $1', [productId])).rows[0].quantity, 5)
    assert.equal((await pool.query('SELECT COUNT(*)::int AS count FROM inventory_movements WHERE reason LIKE $1', [`%${createdOrder.order_number}%`])).rows[0].count, 2)

    const read = await adminRequest('/api/v1/admin/orders?q=NV-', { session })
    assert.equal((await read.json()).orders.length >= 1, true)
  })

  test('dashboard and financial reports derive metrics from persisted records', async () => {
    const previousCustomerId = randomUUID()
    const previousOrderId = randomUUID()
    await pool.query(
      'INSERT INTO customers (id, name, phone, privacy_consent_at) VALUES ($1, $2, $3, NOW())',
      [previousCustomerId, 'عميل سابق', '+971502223333'],
    )
    await pool.query(
      `INSERT INTO orders (id, order_number, customer_id, total_cents, status, created_at)
       VALUES ($1, $2, $3, 10000, 'new',
         (date_trunc('day', NOW() AT TIME ZONE 'Asia/Dubai') - INTERVAL '1 day' + INTERVAL '12 hours')
         AT TIME ZONE 'Asia/Dubai')`,
      [previousOrderId, `NV-${randomUUID().slice(0, 8)}`, previousCustomerId],
    )
    await pool.query(
      `INSERT INTO order_items (order_id, line_number, product_id, sku, name, quantity, unit_price_cents)
       VALUES ($1, 1, $2, 'TEST-ROSE-01', 'باقة مميزة', 1, 10000)`,
      [previousOrderId, productId],
    )

    const session = await login()
    const dashboard = await adminRequest('/api/v1/admin/dashboard', { session })
    assert.equal(dashboard.status, 200)
    const data = await dashboard.json()
    assert.equal(data.salesTodayCents, 25000)
    assert.equal(data.ordersToday, 2)
    assert.equal(data.saleOrdersToday, 1)
    assert.equal(data.newOrdersToday, 1)
    assert.equal(data.recentOrders.length > 0, true)
    assert.equal(typeof data.lowStockCount, 'number')
    assert.equal(Array.isArray(data.dailySales), true)
    assert.equal(data.dailySales.length, 7)
    assert.equal(data.dailySales.reduce((sum, point) => sum + point.sales_cents, 0), 35000)
    assert.equal(data.dailySales.filter((point) => point.sales_cents === 0).length, 5)
    assert.equal(data.dailySales.reduce((sum, point) => sum + point.share_percent, 0), 100)
    assert.deepEqual(
      data.dailySales.filter((point) => point.sales_cents > 0).map((point) => point.share_percent),
      [28.57, 71.43],
    )
    assert.equal(Array.isArray(data.topProducts), true)
    assert.equal(data.topProducts[0].share_percent, 71.43)
    assert.equal(data.topProducts[1].share_percent, 28.57)

    const reports = await adminRequest('/api/v1/admin/reports', { session })
    assert.equal(reports.status, 200)
    const report = await reports.json()
    assert.equal(report.period, '7d')
    assert.equal(typeof report.gross_sales_cents, 'number')
    assert.equal(typeof report.customer_count, 'number')
    assert.equal(Array.isArray(report.daily), true)
    assert.equal(report.daily.length, 7)
    assert.equal(report.daily.reduce((sum, point) => sum + point.share_percent, 0), 100)
    assert.equal(Array.isArray(report.statusCounts), true)
    assert.equal(Array.isArray(report.topProducts), true)
    assert.equal(report.topProducts[0].share_percent, 71.43)
    assert.equal(report.topProducts[1].share_percent, 28.57)

    const settings = await adminRequest('/api/v1/admin/settings', { session })
    assert.equal(settings.status, 200)
    const settingsData = await settings.json()
    assert.equal(settingsData.providers.payments.length >= 8, true)
    assert.equal(settingsData.providers.delivery.length >= 6, true)
    assert.equal(settingsData.providers.accounting.length >= 4, true)

    const saveSetting = await adminRequest('/api/v1/admin/settings', {
      method: 'PATCH',
      session,
      body: { key: 'payments', value: { provider: 'paytabs', status: 'pending_credentials' } },
    })
    assert.equal(saveSetting.status, 200)
    await pool.query('DELETE FROM orders WHERE id = $1', [previousOrderId])
    await pool.query('DELETE FROM customers WHERE id = $1', [previousCustomerId])
  })

  test('database export and replace import preserve operational tables', async () => {
    const session = await login()
    const exported = await adminRequest('/api/v1/admin/database/export', { session })
    assert.equal(exported.status, 200)
    const backup = await exported.json()
    assert.equal(backup.schemaVersion, 1)
    assert.equal(backup.mode, 'replace')
    assert.equal(backup.tables.products.length >= 2, true)
    assert.equal(backup.tables.orders.length >= 2, true)
    assert.equal(backup.tables.order_items.length >= 2, true)

    const imported = await adminRequest('/api/v1/admin/database/import', {
      method: 'POST',
      session,
      body: backup,
    })
    assert.equal(imported.status, 200)
    const result = await imported.json()
    assert.equal(result.imported.products, backup.tables.products.length)
    assert.equal(result.imported.orders, backup.tables.orders.length)
    assert.equal(result.imported.order_items, backup.tables.order_items.length)

    const restored = await adminRequest('/api/v1/admin/database/export', { session })
    const restoredBackup = await restored.json()
    assert.deepEqual(restoredBackup.tables.products, backup.tables.products)
    assert.deepEqual(restoredBackup.tables.orders, backup.tables.orders)
  })
}

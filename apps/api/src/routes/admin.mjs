import { randomBytes, randomUUID } from 'node:crypto'
import {
  ALLOWED_ORDER_TRANSITIONS,
  INQUIRY_STATUS_SET,
  ORDER_STATUS_SET,
  SETTINGS_KEY_SET,
} from '../domain/orders.mjs'
import {
  createPasswordDigest,
  safeEqual,
  sha256,
  verifyPassword,
} from '../lib/crypto.mjs'
import {
  SESSION_COOKIE,
  getCookie,
  readJsonBody,
  sendError,
  sendJson,
  setSessionCookie,
} from '../lib/http.mjs'
import { mapOrder, mapProduct } from '../lib/mappers.mjs'
import {
  integerField,
  stringField,
  validateProduct,
} from '../lib/validation.mjs'

const SESSION_LIFETIME_MS = 8 * 60 * 60 * 1000
const LOGIN_WINDOW_MS = 15 * 60 * 1000
const LOGIN_ATTEMPT_LIMIT = 8
const MAX_TRACKED_ADDRESSES = 10000
const MAX_PRODUCT_IMPORT_ROWS = 2000
const MAX_DATABASE_IMPORT_BYTES = 10 * 1024 * 1024

const ORDER_WITH_CUSTOMER_SELECT = `
  SELECT o.id, o.order_number, o.customer_id, o.total_cents, o.status, o.payment_status,
    o.delivery_status, o.inventory_reserved, o.created_at, o.updated_at,
    COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'productId', oi.product_id,
        'sku', oi.sku,
        'name', oi.name,
        'quantity', oi.quantity,
        'unitPriceCents', oi.unit_price_cents
      ) ORDER BY oi.line_number)
      FROM order_items oi WHERE oi.order_id = o.id
    ), '[]'::jsonb) AS items,
    c.name AS customer_name, c.phone AS customer_phone
  FROM orders o
  JOIN customers c ON c.id = o.customer_id
`

const DAILY_SALES_QUERY = `
  WITH calendar AS (
    SELECT generate_series(
      date_trunc('day', NOW() AT TIME ZONE 'Asia/Dubai') - INTERVAL '6 days',
      date_trunc('day', NOW() AT TIME ZONE 'Asia/Dubai'),
      INTERVAL '1 day'
    ) AS day_start
  ), daily AS (
    SELECT calendar.day_start,
      COALESCE(SUM(o.total_cents) FILTER (WHERE o.status <> 'cancelled'), 0)::int AS sales_cents,
      COUNT(o.id)::int AS orders_count
    FROM calendar
    LEFT JOIN orders o
      ON o.created_at >= (calendar.day_start AT TIME ZONE 'Asia/Dubai')
      AND o.created_at < NOW()
      AND o.created_at < ((calendar.day_start + INTERVAL '1 day') AT TIME ZONE 'Asia/Dubai')
    GROUP BY calendar.day_start
  )
  SELECT to_char(day_start, 'DD/MM') AS label, sales_cents, orders_count,
    CASE WHEN SUM(sales_cents) OVER () > 0
      THEN ROUND(100.0 * sales_cents / NULLIF(SUM(sales_cents) OVER (), 0), 2)
      ELSE 0
    END::float8 AS share_percent
  FROM daily
  ORDER BY day_start
`

const TOP_PRODUCTS_QUERY = `
  WITH product_sales AS (
    SELECT oi.name,
      SUM(oi.quantity)::int AS quantity,
      SUM(oi.quantity::bigint * oi.unit_price_cents)::int AS revenue_cents
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.id
    WHERE o.status <> 'cancelled'
      AND o.created_at >= (
        (date_trunc('day', NOW() AT TIME ZONE 'Asia/Dubai') - INTERVAL '6 days')
        AT TIME ZONE 'Asia/Dubai'
      )
      AND o.created_at < NOW()
    GROUP BY oi.name
  ), product_shares AS (
    SELECT name, quantity, revenue_cents,
      ROUND(100.0 * revenue_cents / NULLIF(SUM(revenue_cents) OVER (), 0), 2)::float8 AS share_percent
    FROM product_sales
  )
  SELECT name, quantity, revenue_cents, share_percent
  FROM product_shares
  ORDER BY revenue_cents DESC
  LIMIT 5
`

const PROVIDERS = Object.freeze({
  payments: [
    { id: 'paypal', name: 'PayPal', methods: ['بطاقات دولية', 'PayPal'] },
    { id: 'paytabs', name: 'PayTabs', methods: ['بطاقات', 'Apple Pay'] },
    { id: 'telr', name: 'Telr', methods: ['بطاقات', 'Apple Pay', 'Google Pay'] },
    { id: 'network', name: 'Network International', methods: ['Visa', 'Mastercard', 'Apple Pay'] },
    { id: 'checkout', name: 'Checkout.com', methods: ['بطاقات', 'Apple Pay', 'Google Pay'] },
    { id: 'stripe', name: 'Stripe', methods: ['بطاقات', 'Apple Pay', 'Google Pay'] },
    { id: 'tamara', name: 'Tamara', methods: ['اشترِ الآن وادفع لاحقاً'] },
    { id: 'tabby', name: 'Tabby', methods: ['تقسيط', 'ادفع لاحقاً'] },
  ],
  delivery: [
    { id: 'aramex', name: 'Aramex', scope: 'دولي ومحلي' },
    { id: 'quiqup', name: 'Quiqup', scope: 'توصيل سريع في الإمارات' },
    { id: 'shipa', name: 'Shipa', scope: 'توصيل وإرجاع' },
    { id: 'jeebly', name: 'Jeebly', scope: 'توصيل محلي في الإمارات' },
    { id: 'imile', name: 'iMile', scope: 'توصيل التجارة الإلكترونية' },
    { id: 'emirates_post', name: 'Emirates Post', scope: 'بريد وتوصيل وطني' },
  ],
  accounting: [
    { id: 'zoho', name: 'Zoho Books' },
    { id: 'xero', name: 'Xero' },
    { id: 'quickbooks', name: 'QuickBooks' },
    { id: 'sage', name: 'Sage' },
  ],
})

const DATABASE_EXPORT_TABLES = Object.freeze({
  products: [
    'id', 'sku', 'name', 'category', 'price_cents', 'image', 'active', 'quantity',
    'low_stock_threshold', 'created_at', 'updated_at',
  ],
  customers: ['id', 'name', 'phone', 'privacy_consent_at', 'created_at'],
  inquiries: [
    'id', 'customer_id', 'topic', 'message', 'status', 'created_at', 'updated_at',
  ],
  orders: [
    'id', 'order_number', 'customer_id', 'total_cents', 'status', 'payment_status',
    'delivery_status', 'inventory_reserved', 'created_at', 'updated_at',
  ],
  order_items: [
    'order_id', 'line_number', 'product_id', 'sku', 'name', 'quantity',
    'unit_price_cents',
  ],
  inventory_movements: [
    'id', 'product_id', 'delta', 'reason', 'actor', 'created_at',
  ],
  app_settings: ['key', 'value', 'updated_at'],
})

function databaseImportError(message) {
  const error = new Error(message)
  error.status = 422
  return error
}

function validateDatabaseBackup(body) {
  if (body.schemaVersion !== 1 || body.mode !== 'replace') {
    throw databaseImportError('يجب أن يكون ملف الاستيراد نسخة قاعدة بيانات مدعومة بوضع replace.')
  }
  if (!body.tables || typeof body.tables !== 'object' || Array.isArray(body.tables)) {
    throw databaseImportError('ملف قاعدة البيانات لا يحتوي على جداول صالحة.')
  }
  for (const table of Object.keys(DATABASE_EXPORT_TABLES)) {
    if (!Array.isArray(body.tables[table])) {
      throw databaseImportError(`جدول ${table} مفقود من ملف قاعدة البيانات.`)
    }
  }
  if (body.tables.products.length > 5000 || body.tables.customers.length > 10000 ||
    body.tables.orders.length > 20000 || body.tables.order_items.length > 50000 ||
    body.tables.inquiries.length > 10000 || body.tables.inventory_movements.length > 50000 ||
    body.tables.app_settings.length > 100) {
    throw databaseImportError('ملف قاعدة البيانات أكبر من الحد المسموح للاستيراد.')
  }
}

async function insertDatabaseRows(client, table, rows) {
  const columns = DATABASE_EXPORT_TABLES[table]
  for (const row of rows) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) {
      throw databaseImportError(`صف غير صالح في جدول ${table}.`)
    }
    const values = columns.map((column) => row[column])
    if (values.some((value) => value === undefined)) {
      throw databaseImportError(`صف ناقص في جدول ${table}.`)
    }
    const placeholders = columns.map((_, index) => `$${index + 1}`).join(', ')
    await client.query(
      `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders})`,
      values,
    )
  }
}

export function createAdminRoutes({
  pool,
  adminEmail,
  adminPassword,
  secureCookies,
  clock = Date.now,
}) {
  const loginAttempts = new Map()
  const passwordDigest = adminEmail && adminPassword ? createPasswordDigest(adminPassword) : null

  async function getSession(request) {
    const token = getCookie(request, SESSION_COOKIE)
    if (!token || token.length > 200) return null
    const result = await pool.query(
      'SELECT admin_email, csrf_hash FROM admin_sessions WHERE token_hash = $1 AND expires_at > NOW()',
      [sha256(token)],
    )
    if (result.rowCount !== 1) return null
    return { email: result.rows[0].admin_email, csrfHash: result.rows[0].csrf_hash }
  }

  async function requireAdmin(request, response, { write = false } = {}) {
    const session = await getSession(request)
    if (!session) {
      sendError(response, 401, 'unauthorized', 'سجّل الدخول للمتابعة.')
      return null
    }
    if (write && !safeEqual(sha256(request.headers['x-csrf-token'] ?? ''), session.csrfHash)) {
      sendError(response, 403, 'csrf_invalid', 'تعذر التحقق من الطلب. حدّث الصفحة وحاول مجدداً.')
      return null
    }
    return session
  }

  function registerFailedLogin(address, now) {
    const current = loginAttempts.get(address) ?? { count: 0, expiresAt: now + LOGIN_WINDOW_MS }
    current.count += 1
    loginAttempts.set(address, current)
  }

  async function handleLogin(request, response) {
    if (!adminEmail || !adminPassword || !passwordDigest) {
      sendError(
        response,
        503,
        'admin_unconfigured',
        'لم يتم إعداد كلمة مرور مدير النظام على الخادم.',
      )
      return
    }

    const remoteAddress = request.socket.remoteAddress ?? 'unknown'
    const now = clock()
    for (const [address, attempt] of loginAttempts) {
      if (attempt.expiresAt <= now) loginAttempts.delete(address)
    }
    const activeAttempts = loginAttempts.get(remoteAddress)
    if (
      activeAttempts?.count >= LOGIN_ATTEMPT_LIMIT ||
      (!activeAttempts && loginAttempts.size >= MAX_TRACKED_ADDRESSES)
    ) {
      const retryAt = activeAttempts?.expiresAt ?? now + LOGIN_WINDOW_MS
      response.setHeader('Retry-After', String(Math.max(1, Math.ceil((retryAt - now) / 1000))))
      sendError(
        response,
        429,
        'login_rate_limited',
        'محاولات دخول كثيرة. انتظر قليلاً ثم حاول مجدداً.',
      )
      return
    }

    const body = await readJsonBody(request)
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    const password = typeof body.password === 'string' ? body.password : ''
    const validCredentials =
      safeEqual(email, adminEmail.toLowerCase()) &&
      (await verifyPassword(password, passwordDigest.salt, passwordDigest.hash))

    if (!validCredentials) {
      registerFailedLogin(remoteAddress, now)
      sendError(
        response,
        401,
        'invalid_credentials',
        'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
      )
      return
    }

    loginAttempts.delete(remoteAddress)
    const token = randomBytes(32).toString('base64url')
    const csrf = randomBytes(32).toString('base64url')
    const expiresAt = new Date(now + SESSION_LIFETIME_MS)
    await pool.query('DELETE FROM admin_sessions WHERE expires_at <= NOW()')
    await pool.query(
      'INSERT INTO admin_sessions (token_hash, csrf_hash, admin_email, expires_at) VALUES ($1, $2, $3, $4)',
      [sha256(token), sha256(csrf), adminEmail, expiresAt],
    )
    setSessionCookie(response, token, secureCookies, Math.floor(SESSION_LIFETIME_MS / 1000))
    sendJson(response, 200, { email: adminEmail, csrfToken: csrf, expiresAt })
  }

  async function handleLogout(request, response) {
    const session = await requireAdmin(request, response, { write: true })
    if (!session) return
    const token = getCookie(request, SESSION_COOKIE)
    await pool.query('DELETE FROM admin_sessions WHERE token_hash = $1', [sha256(token)])
    setSessionCookie(response, '', secureCookies)
    sendJson(response, 200, { ok: true })
  }

  async function handleSession(request, response, method) {
    const session = await getSession(request)
    if (!session) {
      sendError(response, 401, 'unauthorized', 'سجّل الدخول للمتابعة.')
      return
    }
    const csrfToken = randomBytes(32).toString('base64url')
    await pool.query('UPDATE admin_sessions SET csrf_hash = $1 WHERE token_hash = $2', [
      sha256(csrfToken),
      sha256(getCookie(request, SESSION_COOKIE)),
    ])
    sendJson(response, 200, { email: session.email, csrfToken }, method)
  }

  async function handleDashboard(response) {
    const [sales, orderCounts, products, latestOrders, dailySales, topProducts] =
      await Promise.all([
        pool.query(`SELECT COALESCE(SUM(total_cents) FILTER (WHERE status <> 'cancelled'), 0)::int AS total_cents,
          COUNT(*)::int AS order_count,
          COUNT(*) FILTER (WHERE status <> 'cancelled')::int AS sale_order_count,
          COUNT(*) FILTER (WHERE status = 'new')::int AS new_order_count
          FROM orders
          WHERE created_at >= (
            date_trunc('day', NOW() AT TIME ZONE 'Asia/Dubai') AT TIME ZONE 'Asia/Dubai'
          ) AND created_at < NOW()`),
        pool.query(
          `SELECT status, COUNT(*)::int AS count FROM orders
           WHERE created_at >= (
             (date_trunc('day', NOW() AT TIME ZONE 'Asia/Dubai') - INTERVAL '6 days')
             AT TIME ZONE 'Asia/Dubai'
           ) AND created_at < NOW() GROUP BY status`,
        ),
        pool.query(`SELECT COUNT(*) FILTER (WHERE quantity <= low_stock_threshold)::int AS low_stock_count,
          COUNT(*) FILTER (WHERE quantity = 0)::int AS out_of_stock_count FROM products WHERE active = TRUE`),
        pool.query(`${ORDER_WITH_CUSTOMER_SELECT} ORDER BY o.created_at DESC LIMIT 5`),
        pool.query(DAILY_SALES_QUERY),
        pool.query(TOP_PRODUCTS_QUERY),
      ])
    sendJson(response, 200, {
      salesTodayCents: sales.rows[0].total_cents,
      ordersToday: sales.rows[0].order_count,
      saleOrdersToday: sales.rows[0].sale_order_count,
      newOrdersToday: sales.rows[0].new_order_count,
      ordersLast7Days: orderCounts.rows,
      lowStockCount: products.rows[0].low_stock_count,
      outOfStockCount: products.rows[0].out_of_stock_count,
      recentOrders: latestOrders.rows.map(mapOrder),
      dailySales: dailySales.rows,
      topProducts: topProducts.rows,
    })
  }

  async function handleListOrders(requestUrl, response) {
    const status = requestUrl.searchParams.get('status')
    const query = requestUrl.searchParams.get('q')?.trim().slice(0, 100) ?? ''
    const { rows } = await pool.query(
      `${ORDER_WITH_CUSTOMER_SELECT}
       WHERE ($1::text IS NULL OR o.status = $1)
       AND ($2 = '' OR o.order_number ILIKE '%' || $2 || '%' OR c.name ILIKE '%' || $2 || '%' OR c.phone ILIKE '%' || $2 || '%')
       ORDER BY o.created_at DESC LIMIT 100`,
      [status || null, query],
    )
    sendJson(response, 200, { orders: rows.map(mapOrder) })
  }

  async function handleUpdateOrder(request, response, orderId, session) {
    const body = await readJsonBody(request)
    if (!ORDER_STATUS_SET.has(body.status)) {
      sendError(response, 422, 'validation_failed', 'حالة الطلب غير صالحة.')
      return
    }

    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const existing = await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [orderId])
      if (existing.rowCount === 0) {
        await client.query('ROLLBACK')
        sendError(response, 404, 'order_not_found', 'الطلب غير موجود.')
        return
      }
      const current = existing.rows[0]
      if (!ALLOWED_ORDER_TRANSITIONS[current.status].has(body.status)) {
        await client.query('ROLLBACK')
        sendError(response, 409, 'invalid_transition', 'لا يمكن نقل الطلب إلى هذه الحالة.')
        return
      }
      const needsInventoryItems =
        (current.status === 'new' && body.status === 'preparing') ||
        (body.status === 'cancelled' && current.inventory_reserved)
      const inventoryItems = needsInventoryItems
        ? await client.query(
            `SELECT product_id AS "productId", sku, name, quantity
             FROM order_items WHERE order_id = $1 ORDER BY line_number`,
            [orderId],
          )
        : null
      if (needsInventoryItems && !inventoryItems?.rowCount) {
        await client.query('ROLLBACK')
        sendError(response, 409, 'order_items_missing', 'تعذر العثور على تفاصيل عناصر الطلب.')
        return
      }
      if (current.status === 'new' && body.status === 'preparing') {
        for (const item of inventoryItems.rows) {
          const { rows } = await client.query(
            'UPDATE products SET quantity = quantity - $1, updated_at = NOW() WHERE id = $2 AND active = TRUE AND quantity >= $1 RETURNING id, quantity',
            [item.quantity, item.productId],
          )
          if (!rows[0]) {
            await client.query('ROLLBACK')
            sendError(response, 409, 'insufficient_stock', `المخزون غير كافٍ للمنتج ${item.name}.`)
            return
          }
          await client.query(
            'INSERT INTO inventory_movements (id, product_id, delta, reason, actor) VALUES ($1,$2,$3,$4,$5)',
            [
              randomUUID(),
              item.productId,
              -item.quantity,
              `حجز الطلب ${current.order_number}`,
              session.email,
            ],
          )
        }
        await client.query('UPDATE orders SET inventory_reserved = TRUE WHERE id = $1', [orderId])
      }
      if (body.status === 'cancelled' && current.inventory_reserved) {
        for (const item of inventoryItems.rows) {
          await client.query(
            'UPDATE products SET quantity = quantity + $1, updated_at = NOW() WHERE id = $2',
            [item.quantity, item.productId],
          )
          await client.query(
            'INSERT INTO inventory_movements (id, product_id, delta, reason, actor) VALUES ($1,$2,$3,$4,$5)',
            [
              randomUUID(),
              item.productId,
              item.quantity,
              `إرجاع مخزون الطلب ${current.order_number}`,
              session.email,
            ],
          )
        }
      }
      await client.query(
        `UPDATE orders SET status = $1, updated_at = NOW(),
         inventory_reserved = CASE WHEN $1 = 'cancelled' THEN FALSE WHEN $1 = 'preparing' THEN TRUE ELSE inventory_reserved END,
         delivery_status = CASE WHEN $1 = 'out_for_delivery' THEN 'in_transit' WHEN $1 = 'delivered' THEN 'delivered' ELSE delivery_status END
         WHERE id = $2`,
        [body.status, orderId],
      )
      const order = await client.query(
        `${ORDER_WITH_CUSTOMER_SELECT} WHERE o.id = $1`,
        [orderId],
      )
      await client.query('COMMIT')
      sendJson(response, 200, { order: mapOrder(order.rows[0]) })
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  async function handleListProducts(response) {
    const { rows } = await pool.query('SELECT * FROM products ORDER BY created_at DESC')
    sendJson(response, 200, { products: rows.map(mapProduct) })
  }

  async function handleCreateProduct(request, response) {
    const body = await readJsonBody(request)
    const errors = validateProduct(body)
    if (errors.length) {
      sendError(response, 422, 'validation_failed', errors[0])
      return
    }
    const id = randomUUID()
    const { rows } = await pool.query(
      `INSERT INTO products (id, sku, name, category, price_cents, image, quantity, low_stock_threshold)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [
        id,
        body.sku.trim(),
        body.name.trim(),
        body.category.trim(),
        body.priceCents,
        body.image ?? '',
        body.quantity,
        body.lowStockThreshold,
      ],
    )
    sendJson(response, 201, { product: mapProduct(rows[0]) })
  }

  async function handleUpdateProduct(request, response, productId) {
    const body = await readJsonBody(request)
    if ('quantity' in body) {
      sendError(
        response,
        422,
        'validation_failed',
        'استخدم تسوية المخزون لتسجيل تغييرات الكمية.',
      )
      return
    }
    const errors = validateProduct(body, { partial: true })
    if (errors.length || Object.keys(body).length === 0) {
      sendError(
        response,
        422,
        'validation_failed',
        errors[0] ?? 'Provide at least one product field.',
      )
      return
    }
    const fields = {
      sku: 'sku',
      name: 'name',
      category: 'category',
      priceCents: 'price_cents',
      image: 'image',
      active: 'active',
      quantity: 'quantity',
      lowStockThreshold: 'low_stock_threshold',
    }
    const updates = Object.entries(fields).filter(([key]) => key in body)
    const values = updates.map(([key]) =>
      key === 'sku' || key === 'name' || key === 'category' ? body[key].trim() : body[key],
    )
    const assignments = updates.map(([, column], index) => `${column} = $${index + 1}`)
    values.push(productId)
    const { rows } = await pool.query(
      `UPDATE products SET ${assignments.join(', ')}, updated_at = NOW() WHERE id = $${values.length} RETURNING *`,
      values,
    )
    if (!rows[0]) {
      sendError(response, 404, 'product_not_found', 'المنتج غير موجود.')
      return
    }
    sendJson(response, 200, { product: mapProduct(rows[0]) })
  }

  async function handleListInventory(response) {
    const { rows } = await pool.query('SELECT * FROM products ORDER BY quantity ASC, name ASC')
    sendJson(response, 200, { inventory: rows.map(mapProduct) })
  }

  async function handleAdjustInventory(request, response, productId, session) {
    const body = await readJsonBody(request)
    const errors = [
      integerField(body.delta, 'delta', { min: -1000000, max: 1000000 }),
      stringField(body.reason, 'reason', { max: 200 }),
    ].filter(Boolean)
    if (errors.length || body.delta === 0) {
      sendError(response, 422, 'validation_failed', errors[0] ?? 'delta cannot be zero.')
      return
    }

    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const { rows } = await client.query('SELECT * FROM products WHERE id = $1 FOR UPDATE', [
        productId,
      ])
      if (!rows[0]) {
        await client.query('ROLLBACK')
        sendError(response, 404, 'product_not_found', 'المنتج غير موجود.')
        return
      }
      const nextQuantity = rows[0].quantity + body.delta
      if (nextQuantity < 0) {
        await client.query('ROLLBACK')
        sendError(response, 409, 'insufficient_stock', 'لا يمكن أن تصبح الكمية سالبة.')
        return
      }
      await client.query('UPDATE products SET quantity = $1, updated_at = NOW() WHERE id = $2', [
        nextQuantity,
        productId,
      ])
      await client.query(
        'INSERT INTO inventory_movements (id, product_id, delta, reason, actor) VALUES ($1,$2,$3,$4,$5)',
        [randomUUID(), productId, body.delta, body.reason.trim(), session.email],
      )
      await client.query('COMMIT')
      const updated = await client.query('SELECT * FROM products WHERE id = $1', [productId])
      sendJson(response, 200, { product: mapProduct(updated.rows[0]) })
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  async function handleListCustomers(response) {
    const { rows } = await pool.query(
      `SELECT c.id, c.name, c.phone, c.created_at, COUNT(o.id)::int AS order_count
       FROM customers c LEFT JOIN orders o ON o.customer_id = c.id
       GROUP BY c.id ORDER BY c.created_at DESC LIMIT 100`,
    )
    sendJson(response, 200, { customers: rows })
  }

  async function handleListInquiries(response) {
    const { rows } = await pool.query(
      `SELECT i.id, i.topic, i.message, i.status, i.created_at, c.name AS customer_name, c.phone AS customer_phone
       FROM inquiries i JOIN customers c ON c.id = i.customer_id ORDER BY i.created_at DESC LIMIT 100`,
    )
    sendJson(response, 200, { inquiries: rows })
  }

  async function handleUpdateInquiry(request, response, inquiryId) {
    const body = await readJsonBody(request)
    if (!INQUIRY_STATUS_SET.has(body.status)) {
      sendError(response, 422, 'validation_failed', 'حالة الاستفسار غير صالحة.')
      return
    }
    const result = await pool.query(
      'UPDATE inquiries SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING id, topic, message, status, created_at',
      [body.status, inquiryId],
    )
    if (!result.rows[0]) {
      sendError(response, 404, 'inquiry_not_found', 'الاستفسار غير موجود.')
      return
    }
    sendJson(response, 200, { inquiry: result.rows[0] })
  }

  async function handleReports(response) {
    const [summary, daily, statusCounts, topProducts] = await Promise.all([
      pool.query(`SELECT COUNT(*)::int AS orders_count,
        COALESCE(SUM(total_cents) FILTER (WHERE status NOT IN ('cancelled')), 0)::int AS gross_sales_cents,
        COALESCE(SUM(total_cents) FILTER (WHERE payment_status = 'paid'), 0)::int AS paid_sales_cents,
        COUNT(DISTINCT customer_id)::int AS customer_count,
        COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled_count,
        CASE WHEN COUNT(*) FILTER (WHERE status NOT IN ('cancelled')) > 0
          THEN (SUM(total_cents) FILTER (WHERE status NOT IN ('cancelled')) / COUNT(*) FILTER (WHERE status NOT IN ('cancelled')))::int
          ELSE 0 END AS average_order_cents
        FROM orders
        WHERE created_at >= (
          (date_trunc('day', NOW() AT TIME ZONE 'Asia/Dubai') - INTERVAL '6 days')
          AT TIME ZONE 'Asia/Dubai'
        ) AND created_at < NOW()`),
      pool.query(DAILY_SALES_QUERY),
      pool.query(`SELECT status, COUNT(*)::int AS count FROM orders
        WHERE created_at >= (
          (date_trunc('day', NOW() AT TIME ZONE 'Asia/Dubai') - INTERVAL '6 days')
          AT TIME ZONE 'Asia/Dubai'
        ) AND created_at < NOW() GROUP BY status`),
      pool.query(TOP_PRODUCTS_QUERY),
    ])
    sendJson(response, 200, {
      period: '7d',
      ...summary.rows[0],
      daily: daily.rows,
      statusCounts: statusCounts.rows,
      topProducts: topProducts.rows,
    })
  }

  async function handleGetSettings(response) {
    const { rows } = await pool.query('SELECT key, value FROM app_settings')
    const values = Object.fromEntries(rows.map((row) => [row.key, row.value]))
    sendJson(response, 200, { settings: values, providers: PROVIDERS })
  }

  async function handleUpdateSettings(request, response) {
    const body = await readJsonBody(request)
    if (!body.key || typeof body.key !== 'string' || body.key.length > 80) {
      sendError(response, 422, 'validation_failed', 'مفتاح الإعداد غير صالح.')
      return
    }
    if (!SETTINGS_KEY_SET.has(body.key)) {
      sendError(response, 422, 'validation_failed', 'قسم الإعداد غير مدعوم.')
      return
    }
    if (!body.value || typeof body.value !== 'object' || Array.isArray(body.value)) {
      sendError(response, 422, 'validation_failed', 'قيمة الإعداد غير صالحة.')
      return
    }
    const { rows } = await pool.query(
      `INSERT INTO app_settings (key, value, updated_at) VALUES ($1,$2::jsonb,NOW())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
       RETURNING key, value`,
      [body.key, JSON.stringify(body.value)],
    )
    sendJson(response, 200, { setting: rows[0] })
  }

  async function handleImportProducts(request, response) {
    const body = await readJsonBody(request, { maxBytes: 2 * 1024 * 1024 })
    if (!Array.isArray(body.products) || body.products.length < 1 ||
      body.products.length > MAX_PRODUCT_IMPORT_ROWS) {
      sendError(response, 422, 'validation_failed', 'يجب أن تحتوي ملف Excel على 1–2000 منتج.')
      return
    }
    for (const product of body.products) {
      const errors = validateProduct(product)
      if (errors.length || ('active' in product && typeof product.active !== 'boolean')) {
        sendError(response, 422, 'validation_failed', errors[0] ?? 'حالة النشاط غير صالحة.')
        return
      }
    }

    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      let imported = 0
      for (const product of body.products) {
        await client.query(
          `INSERT INTO products (
            id, sku, name, category, price_cents, image, active, quantity, low_stock_threshold
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
          ON CONFLICT (sku) DO UPDATE SET
            name = EXCLUDED.name,
            category = EXCLUDED.category,
            price_cents = EXCLUDED.price_cents,
            image = EXCLUDED.image,
            active = EXCLUDED.active,
            quantity = EXCLUDED.quantity,
            low_stock_threshold = EXCLUDED.low_stock_threshold,
            updated_at = NOW()`,
          [
            randomUUID(),
            product.sku.trim(),
            product.name.trim(),
            product.category.trim(),
            product.priceCents,
            product.image ?? '',
            product.active ?? true,
            product.quantity,
            product.lowStockThreshold,
          ],
        )
        imported += 1
      }
      await client.query('COMMIT')
      sendJson(response, 200, { imported })
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  async function handleExportDatabase(response) {
    const [products, customers, inquiries, orders, orderItems, inventoryMovements, settings] =
      await Promise.all([
        pool.query(`SELECT ${DATABASE_EXPORT_TABLES.products.join(', ')} FROM products ORDER BY created_at`),
        pool.query(`SELECT ${DATABASE_EXPORT_TABLES.customers.join(', ')} FROM customers ORDER BY created_at`),
        pool.query(`SELECT ${DATABASE_EXPORT_TABLES.inquiries.join(', ')} FROM inquiries ORDER BY created_at`),
        pool.query(`SELECT ${DATABASE_EXPORT_TABLES.orders.join(', ')} FROM orders ORDER BY created_at`),
        pool.query(`SELECT ${DATABASE_EXPORT_TABLES.order_items.join(', ')} FROM order_items ORDER BY order_id, line_number`),
        pool.query(`SELECT ${DATABASE_EXPORT_TABLES.inventory_movements.join(', ')} FROM inventory_movements ORDER BY created_at`),
        pool.query(`SELECT ${DATABASE_EXPORT_TABLES.app_settings.join(', ')} FROM app_settings ORDER BY key`),
      ])
    sendJson(response, 200, {
      schemaVersion: 1,
      mode: 'replace',
      exportedAt: new Date().toISOString(),
      tables: {
        products: products.rows,
        customers: customers.rows,
        inquiries: inquiries.rows,
        orders: orders.rows,
        order_items: orderItems.rows,
        inventory_movements: inventoryMovements.rows,
        app_settings: settings.rows,
      },
    })
  }

  async function handleImportDatabase(request, response) {
    const body = await readJsonBody(request, { maxBytes: MAX_DATABASE_IMPORT_BYTES })
    validateDatabaseBackup(body)
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      await client.query(
        `TRUNCATE inventory_movements, order_items, orders, inquiries, customers, products,
         app_settings CASCADE`,
      )
      await insertDatabaseRows(client, 'products', body.tables.products)
      await insertDatabaseRows(client, 'customers', body.tables.customers)
      await insertDatabaseRows(client, 'inquiries', body.tables.inquiries)
      await insertDatabaseRows(client, 'orders', body.tables.orders)
      await insertDatabaseRows(client, 'order_items', body.tables.order_items)
      await insertDatabaseRows(client, 'inventory_movements', body.tables.inventory_movements)
      await insertDatabaseRows(client, 'app_settings', body.tables.app_settings)
      await client.query('COMMIT')
      sendJson(response, 200, {
        imported: {
          products: body.tables.products.length,
          customers: body.tables.customers.length,
          inquiries: body.tables.inquiries.length,
          orders: body.tables.orders.length,
          order_items: body.tables.order_items.length,
          inventory_movements: body.tables.inventory_movements.length,
          app_settings: body.tables.app_settings.length,
        },
      })
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  return {
    async handle({ request, response, method, path, url }) {
      if (path === '/api/v1/admin/login' && method === 'POST') {
        await handleLogin(request, response)
        return true
      }
      if (path === '/api/v1/admin/logout' && method === 'POST') {
        await handleLogout(request, response)
        return true
      }
      if (path === '/api/v1/admin/session' && (method === 'GET' || method === 'HEAD')) {
        await handleSession(request, response, method)
        return true
      }
      if (!path.startsWith('/api/v1/admin/')) return false

      const write = method === 'POST' || method === 'PATCH'
      const session = await requireAdmin(request, response, { write })
      if (!session) return true

      if (path === '/api/v1/admin/dashboard' && method === 'GET') {
        await handleDashboard(response)
        return true
      }
      if (path === '/api/v1/admin/orders' && method === 'GET') {
        await handleListOrders(url, response)
        return true
      }
      const orderMatch = path.match(/^\/api\/v1\/admin\/orders\/([0-9a-f-]{36})$/i)
      if (orderMatch && method === 'PATCH') {
        await handleUpdateOrder(request, response, orderMatch[1], session)
        return true
      }
      if (path === '/api/v1/admin/products' && method === 'GET') {
        await handleListProducts(response)
        return true
      }
      if (path === '/api/v1/admin/products' && method === 'POST') {
        await handleCreateProduct(request, response)
        return true
      }
      const productMatch = path.match(/^\/api\/v1\/admin\/products\/([0-9a-f-]{36})$/i)
      if (productMatch && method === 'PATCH') {
        await handleUpdateProduct(request, response, productMatch[1])
        return true
      }
      if (path === '/api/v1/admin/inventory' && method === 'GET') {
        await handleListInventory(response)
        return true
      }
      const inventoryMatch = path.match(
        /^\/api\/v1\/admin\/inventory\/([0-9a-f-]{36})\/adjust$/i,
      )
      if (inventoryMatch && method === 'POST') {
        await handleAdjustInventory(request, response, inventoryMatch[1], session)
        return true
      }
      if (path === '/api/v1/admin/customers' && method === 'GET') {
        await handleListCustomers(response)
        return true
      }
      if (path === '/api/v1/admin/inquiries' && method === 'GET') {
        await handleListInquiries(response)
        return true
      }
      const inquiryMatch = path.match(/^\/api\/v1\/admin\/inquiries\/([0-9a-f-]{36})$/i)
      if (inquiryMatch && method === 'PATCH') {
        await handleUpdateInquiry(request, response, inquiryMatch[1])
        return true
      }
      if (path === '/api/v1/admin/reports' && method === 'GET') {
        await handleReports(response)
        return true
      }
      if (path === '/api/v1/admin/settings' && method === 'GET') {
        await handleGetSettings(response)
        return true
      }
      if (path === '/api/v1/admin/settings' && method === 'PATCH') {
        await handleUpdateSettings(request, response)
        return true
      }
      if (path === '/api/v1/admin/products/import' && method === 'POST') {
        await handleImportProducts(request, response)
        return true
      }
      if (path === '/api/v1/admin/database/export' && method === 'GET') {
        await handleExportDatabase(response)
        return true
      }
      if (path === '/api/v1/admin/database/import' && method === 'POST') {
        await handleImportDatabase(request, response)
        return true
      }

      sendError(response, 404, 'not_found', 'المسار غير موجود.')
      return true
    },
  }
}

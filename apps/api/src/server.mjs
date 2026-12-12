import { createHash, createHmac, randomBytes, randomUUID, scrypt as scryptCallback, scryptSync, timingSafeEqual } from 'node:crypto'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { promisify } from 'node:util'
import { pathToFileURL } from 'node:url'
import { Pool } from 'pg'
import { API_HEALTH_RESPONSE, API_ROUTES } from '@nova/shared'

const scrypt = promisify(scryptCallback)
const sessionCookie = 'nova_admin_session'
const sessionLifetimeMs = 8 * 60 * 60 * 1000
const maxBodyBytes = 32 * 1024
const loginWindowMs = 15 * 60 * 1000
const loginAttemptLimit = 8
const schemaUrl = new URL('./schema.sql', import.meta.url)
const orderStatuses = new Set(['new', 'preparing', 'ready', 'out_for_delivery', 'delivered', 'cancelled'])
const allowedOrderTransitions = {
  new: new Set(['preparing', 'cancelled']),
  preparing: new Set(['ready', 'cancelled']),
  ready: new Set(['out_for_delivery', 'cancelled']),
  out_for_delivery: new Set(['delivered']),
  delivered: new Set(),
  cancelled: new Set(),
}

function decodeBase32(value) {
  if (typeof value !== 'string' || !/^[A-Z2-7]{32,64}$/i.test(value)) {
    throw new TypeError('ADMIN_TOTP_SECRET must be a 32-64 character base32 secret')
  }
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let bits = ''
  for (const character of value.toUpperCase()) bits += alphabet.indexOf(character).toString(2).padStart(5, '0')
  const bytes = []
  for (let offset = 0; offset + 8 <= bits.length; offset += 8) bytes.push(Number.parseInt(bits.slice(offset, offset + 8), 2))
  return Buffer.from(bytes)
}

function verifyTotp(secret, token, timestamp = Date.now()) {
  if (typeof token !== 'string' || !/^[0-9]{6}$/.test(token)) return null
  const key = decodeBase32(secret)
  const counter = Math.floor(timestamp / 30000)
  for (let adjustment = -1; adjustment <= 1; adjustment += 1) {
    const counterBuffer = Buffer.alloc(8)
    counterBuffer.writeBigUInt64BE(BigInt(counter + adjustment))
    const digest = createHmac('sha1', key).update(counterBuffer).digest()
    const offset = digest[digest.length - 1] & 0x0f
    const number = (digest.readUInt32BE(offset) & 0x7fffffff) % 1000000
    if (safeEqual(String(number).padStart(6, '0'), token)) return counter + adjustment
  }
  return null
}

export async function initializeApiDatabase(pool) {
  const schema = await readFile(schemaUrl, 'utf8')
  await pool.query(schema)
}

function hash(value) {
  return createHash('sha256').update(value).digest('hex')
}

function safeEqual(left, right) {
  const leftBuffer = Buffer.from(left)
  const rightBuffer = Buffer.from(right)
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer)
}

function setCommonHeaders(response, secureCookies) {
  response.setHeader('Cache-Control', 'no-store')
  response.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'")
  response.setHeader('Referrer-Policy', 'no-referrer')
  response.setHeader('X-Content-Type-Options', 'nosniff')
  response.setHeader('X-Frame-Options', 'DENY')
  response.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  response.setHeader('Cross-Origin-Resource-Policy', 'same-site')
  response.setHeader('Vary', 'Origin')
  response.setHeader('X-Request-Id', randomUUID())
  if (secureCookies) response.setHeader('Strict-Transport-Security', 'max-age=31536000')
}

function sendJson(response, statusCode, payload, method = 'GET') {
  response.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' })
  response.end(method === 'HEAD' ? undefined : JSON.stringify(payload))
}

function sendError(response, status, code, message) {
  sendJson(response, status, { error: { code, message } })
}

function cookieOptions(secureCookies, maxAge = 0) {
  const sameSite = secureCookies ? 'None' : 'Lax'
  return `HttpOnly; Path=/api/v1/admin; SameSite=${sameSite}; Max-Age=${maxAge}${secureCookies ? '; Secure' : ''}`
}

function setSessionCookie(response, token, secureCookies, maxAge = 0) {
  const value = maxAge > 0 ? `${sessionCookie}=${token}; ${cookieOptions(secureCookies, maxAge)}` : `${sessionCookie}=; ${cookieOptions(secureCookies)}`
  response.setHeader('Set-Cookie', value)
}

function getCookie(request, name) {
  const header = request.headers.cookie
  if (!header) return ''
  for (const part of header.split(';')) {
    const [key, ...value] = part.trim().split('=')
    if (key === name) return value.join('=')
  }
  return ''
}

async function readJsonBody(request) {
  const contentType = request.headers['content-type']?.split(';')[0].trim().toLowerCase()
  if (contentType !== 'application/json') {
    const error = new Error('Content-Type must be application/json')
    error.status = 415
    throw error
  }

  const chunks = []
  let size = 0
  for await (const chunk of request) {
    size += chunk.length
    if (size > maxBodyBytes) {
      const error = new Error('Request body is too large')
      error.status = 413
      throw error
    }
    chunks.push(chunk)
  }

  try {
    const value = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (!value || Array.isArray(value) || typeof value !== 'object') throw new TypeError('Expected a JSON object')
    return value
  } catch {
    const error = new Error('Request body must be a valid JSON object')
    error.status = 400
    throw error
  }
}

function stringField(value, label, { min = 1, max = 200 } = {}) {
  if (typeof value !== 'string') return `${label} must be a string`
  const normalized = value.trim()
  if (normalized.length < min || normalized.length > max) return `${label} must contain ${min}-${max} characters`
  return null
}

function integerField(value, label, { min = 0, max = 1000000 } = {}) {
  return Number.isSafeInteger(value) && value >= min && value <= max ? null : `${label} must be an integer between ${min} and ${max}`
}

function validateProduct(body, { partial = false } = {}) {
  const errors = []
  if (!partial || 'sku' in body) errors.push(stringField(body.sku, 'sku', { max: 40 }))
  if (!partial || 'name' in body) errors.push(stringField(body.name, 'name', { max: 120 }))
  if (!partial || 'category' in body) errors.push(stringField(body.category, 'category', { max: 80 }))
  if (!partial || 'priceCents' in body) errors.push(integerField(body.priceCents, 'priceCents'))
  if (!partial || 'quantity' in body) errors.push(integerField(body.quantity, 'quantity'))
  if (!partial || 'lowStockThreshold' in body) errors.push(integerField(body.lowStockThreshold, 'lowStockThreshold'))
  if ('image' in body) errors.push(stringField(body.image, 'image', { min: 0, max: 500 }))
  if ('active' in body && typeof body.active !== 'boolean') errors.push('active must be a boolean')
  return errors.filter(Boolean)
}

function mapProduct(row) {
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

function mapCatalogProduct(row) {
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

function mapOrder(row) {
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

export function createApiServer({
  pool,
  adminEmail = process.env.ADMIN_EMAIL,
  adminPassword = process.env.ADMIN_PASSWORD,
  adminTotpSecret = process.env.ADMIN_TOTP_SECRET,
  webOrigin = process.env.WEB_ORIGIN ?? (process.env.NODE_ENV === 'production' ? undefined : 'http://localhost:5173'),
  secureCookies = process.env.NODE_ENV === 'production',
  clock = Date.now,
} = {}) {
  if (!pool) throw new TypeError('A PostgreSQL pool is required')
  const loginAttempts = new Map()
  let passwordSalt
  let passwordHash
  if (adminEmail && adminPassword) {
    passwordSalt = randomBytes(16)
    passwordHash = scryptSync(adminPassword, passwordSalt, 64)
  }
  if (adminTotpSecret) decodeBase32(adminTotpSecret)

  async function getSession(request) {
    const token = getCookie(request, sessionCookie)
    if (!token || token.length > 200) return null
    const result = await pool.query(
      'SELECT admin_email, csrf_hash FROM admin_sessions WHERE token_hash = $1 AND expires_at > NOW()',
      [hash(token)],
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
    if (write && !safeEqual(hash(request.headers['x-csrf-token'] ?? ''), session.csrfHash)) {
      sendError(response, 403, 'csrf_invalid', 'تعذر التحقق من الطلب. حدّث الصفحة وحاول مجدداً.')
      return null
    }
    return session
  }

  const server = createServer(async (request, response) => {
    setCommonHeaders(response, secureCookies)
    const method = request.method ?? 'GET'
    const requestUrl = new URL(request.url ?? '/', 'http://localhost')
    const origin = request.headers.origin

    if (origin && (!webOrigin || origin !== webOrigin)) {
      sendError(response, 403, 'origin_forbidden', 'المصدر غير مصرح به.')
      return
    }
    if (origin && webOrigin) {
      response.setHeader('Access-Control-Allow-Origin', webOrigin)
      response.setHeader('Access-Control-Allow-Credentials', 'true')
      response.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS')
      response.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-CSRF-Token')
      response.setHeader('Access-Control-Max-Age', '600')
    }
    if (method === 'OPTIONS') {
      response.writeHead(204)
      response.end()
      return
    }
    if (method !== 'GET' && method !== 'HEAD' && method !== 'POST' && method !== 'PATCH') {
      response.setHeader('Allow', 'GET, HEAD, POST, PATCH, OPTIONS')
      sendError(response, 405, 'method_not_allowed', 'الطريقة غير مدعومة.')
      return
    }

    try {
      const path = requestUrl.pathname

      if (path === API_ROUTES.health && (method === 'GET' || method === 'HEAD')) {
        await pool.query('SELECT 1')
        sendJson(response, 200, { ...API_HEALTH_RESPONSE, database: 'connected' }, method)
        return
      }

      if (path === API_ROUTES.catalog && (method === 'GET' || method === 'HEAD')) {
        const { rows } = await pool.query(
          'SELECT id, sku, name, category, price_cents, image, quantity FROM products WHERE active = TRUE ORDER BY created_at DESC',
        )
        sendJson(response, 200, { mode: 'live', products: rows.map(mapCatalogProduct) }, method)
        return
      }

      if (path === '/api/v1/orders' && method === 'POST') {
        const body = await readJsonBody(request)
        const nameError = stringField(body.customerName, 'customerName', { max: 120 })
        const phoneError = stringField(body.phone, 'phone', { min: 8, max: 24 })
        if (nameError || phoneError || body.privacyConsent !== true || !Array.isArray(body.items) || body.items.length < 1 || body.items.length > 20) {
          sendError(response, 422, 'validation_failed', nameError ?? phoneError ?? 'يرجى الموافقة على سياسة الخصوصية وإضافة منتجات صالحة.')
          return
        }
        const phone = body.phone.replace(/[\s()-]/g, '')
        if (!/^\+?[0-9]{8,15}$/.test(phone)) {
          sendError(response, 422, 'validation_failed', 'رقم الهاتف غير صالح.')
          return
        }
        const lineItems = new Map()
        for (const item of body.items) {
          if (!item || typeof item !== 'object' || !/^[0-9a-f-]{36}$/i.test(item.productId) ||
            integerField(item.quantity, 'quantity', { min: 1, max: 99 })) {
            sendError(response, 422, 'validation_failed', 'تحتوي السلة على منتج أو كمية غير صالحة.')
            return
          }
          lineItems.set(item.productId, (lineItems.get(item.productId) ?? 0) + item.quantity)
        }
        if ([...lineItems.values()].some((quantity) => quantity > 99)) {
          sendError(response, 422, 'validation_failed', 'الحد الأقصى للكمية في الطلب هو 99 لكل منتج.')
          return
        }

        const client = await pool.connect()
        try {
          await client.query('BEGIN')
          const productResult = await client.query(
            'SELECT id, sku, name, price_cents, quantity FROM products WHERE active = TRUE AND id = ANY($1::uuid[]) FOR UPDATE',
            [[...lineItems.keys()]],
          )
          if (productResult.rowCount !== lineItems.size) {
            await client.query('ROLLBACK')
            sendError(response, 409, 'product_unavailable', 'أحد المنتجات لم يعد متاحاً.')
            return
          }
          const items = productResult.rows.map((product) => ({
            productId: product.id,
            sku: product.sku,
            name: product.name,
            quantity: lineItems.get(product.id),
            unitPriceCents: product.price_cents,
          }))
          const totalCents = items.reduce((sum, item) => sum + item.quantity * item.unitPriceCents, 0)
          if (!Number.isSafeInteger(totalCents)) {
            await client.query('ROLLBACK')
            sendError(response, 422, 'validation_failed', 'إجمالي الطلب يتجاوز الحد المسموح.')
            return
          }
          const customerResult = await client.query(
            `INSERT INTO customers (id, name, phone, privacy_consent_at) VALUES ($1,$2,$3,NOW())
             ON CONFLICT (phone) DO UPDATE SET name = EXCLUDED.name, privacy_consent_at = NOW()
             RETURNING id`,
            [randomUUID(), body.customerName.trim(), phone],
          )
          const orderNumber = `NV-${randomUUID().slice(0, 8).toUpperCase()}`
          const { rows } = await client.query(
            `INSERT INTO orders (id, order_number, customer_id, items, total_cents, status)
             VALUES ($1,$2,$3,$4,$5,'new') RETURNING id, order_number, items, total_cents, status, payment_status, delivery_status, created_at`,
            [randomUUID(), orderNumber, customerResult.rows[0].id, JSON.stringify(items), totalCents],
          )
          await client.query('COMMIT')
          sendJson(response, 201, {
            order: rows[0],
            notice: 'تم تسجيل طلبك المبدئي؛ الدفع والتوصيل غير متصلين بعد، وسيتواصل المتجر لتأكيده.',
          })
        } catch (error) {
          await client.query('ROLLBACK')
          throw error
        } finally {
          client.release()
        }
        return
      }

      if (path === '/api/v1/inquiries' && method === 'POST') {
        const body = await readJsonBody(request)
        const errors = [
          stringField(body.customerName, 'customerName', { max: 120 }),
          stringField(body.phone, 'phone', { min: 8, max: 24 }),
          stringField(body.topic, 'topic', { max: 120 }),
          stringField(body.message, 'message', { max: 2000 }),
        ].filter(Boolean)
        if (errors.length || body.privacyConsent !== true) {
          sendError(response, 422, 'validation_failed', errors[0] ?? 'الموافقة على سياسة الخصوصية مطلوبة.')
          return
        }
        const phone = body.phone.replace(/[\s()-]/g, '')
        if (!/^\+?[0-9]{8,15}$/.test(phone)) {
          sendError(response, 422, 'validation_failed', 'رقم الهاتف غير صالح.')
          return
        }
        const client = await pool.connect()
        try {
          await client.query('BEGIN')
          const customer = await client.query(
            `INSERT INTO customers (id, name, phone, privacy_consent_at) VALUES ($1,$2,$3,NOW())
             ON CONFLICT (phone) DO UPDATE SET name = EXCLUDED.name, privacy_consent_at = NOW()
             RETURNING id`,
            [randomUUID(), body.customerName.trim(), phone],
          )
          const { rows } = await client.query(
            `INSERT INTO inquiries (id, customer_id, topic, message) VALUES ($1,$2,$3,$4)
             RETURNING id, topic, status, created_at`,
            [randomUUID(), customer.rows[0].id, body.topic.trim(), body.message.trim()],
          )
          await client.query('COMMIT')
          sendJson(response, 201, { inquiry: rows[0], notice: 'تم تسجيل استفسارك، وسيتواصل معك فريق المتجر.' })
        } catch (error) {
          await client.query('ROLLBACK')
          throw error
        } finally {
          client.release()
        }
        return
      }

      if (path === '/api/v1/admin/login' && method === 'POST') {
        if (!adminEmail || !adminPassword || !adminTotpSecret) {
          sendError(response, 503, 'admin_unconfigured', 'لم يتم إعداد كلمة المرور والمصادقة الثنائية لمدير النظام على الخادم.')
          return
        }
        const remoteAddress = request.socket.remoteAddress ?? 'unknown'
        const now = clock()
        for (const [address, attempt] of loginAttempts) {
          if (attempt.expiresAt <= now) loginAttempts.delete(address)
        }
        const activeAttempts = loginAttempts.get(remoteAddress)
        if (activeAttempts?.count >= loginAttemptLimit || (!activeAttempts && loginAttempts.size >= 10000)) {
          response.setHeader('Retry-After', String(Math.max(1, Math.ceil(((activeAttempts?.expiresAt ?? now + loginWindowMs) - now) / 1000))))
          sendError(response, 429, 'login_rate_limited', 'محاولات دخول كثيرة. انتظر قليلاً ثم حاول مجدداً.')
          return
        }
        const body = await readJsonBody(request)
        const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
        const password = typeof body.password === 'string' ? body.password : ''
        const submittedHash = await scrypt(password.slice(0, 256), passwordSalt, 64)
        const totpStep = verifyTotp(adminTotpSecret, body.totpCode, now)
        const validCredentials = safeEqual(email, adminEmail.toLowerCase()) && timingSafeEqual(submittedHash, passwordHash)
        if (!validCredentials || totpStep === null) {
          const current = loginAttempts.get(remoteAddress) ?? { count: 0, expiresAt: now + loginWindowMs }
          current.count += 1
          loginAttempts.set(remoteAddress, current)
          sendError(response, 401, 'invalid_credentials', 'بيانات الدخول أو رمز المصادقة الثنائية غير صحيحة.')
          return
        }

        const acceptedStep = await pool.query(
          `INSERT INTO admin_totp_uses (admin_email, last_step) VALUES ($1,$2)
           ON CONFLICT (admin_email) DO UPDATE SET last_step = EXCLUDED.last_step
           WHERE admin_totp_uses.last_step < EXCLUDED.last_step RETURNING last_step`,
          [adminEmail, totpStep],
        )
        if (!acceptedStep.rowCount) {
          const current = loginAttempts.get(remoteAddress) ?? { count: 0, expiresAt: now + loginWindowMs }
          current.count += 1
          loginAttempts.set(remoteAddress, current)
          sendError(response, 401, 'totp_replayed', 'رمز المصادقة استُخدم مسبقاً. انتظر الرمز التالي.')
          return
        }

        loginAttempts.delete(remoteAddress)
        const token = randomBytes(32).toString('base64url')
        const csrf = randomBytes(32).toString('base64url')
        const expiresAt = new Date(now + sessionLifetimeMs)
        await pool.query('DELETE FROM admin_sessions WHERE expires_at <= NOW()')
        await pool.query(
          'INSERT INTO admin_sessions (token_hash, csrf_hash, admin_email, expires_at) VALUES ($1, $2, $3, $4)',
          [hash(token), hash(csrf), adminEmail, expiresAt],
        )
        setSessionCookie(response, token, secureCookies, Math.floor(sessionLifetimeMs / 1000))
        sendJson(response, 200, { email: adminEmail, csrfToken: csrf, expiresAt })
        return
      }

      if (path === '/api/v1/admin/logout' && method === 'POST') {
        const session = await requireAdmin(request, response, { write: true })
        if (!session) return
        const token = getCookie(request, sessionCookie)
        await pool.query('DELETE FROM admin_sessions WHERE token_hash = $1', [hash(token)])
        setSessionCookie(response, '', secureCookies)
        sendJson(response, 200, { ok: true })
        return
      }

      if (path === '/api/v1/admin/session' && (method === 'GET' || method === 'HEAD')) {
        const session = await getSession(request)
        if (!session) {
          sendError(response, 401, 'unauthorized', 'سجّل الدخول للمتابعة.')
          return
        }
        const csrfToken = randomBytes(32).toString('base64url')
        await pool.query('UPDATE admin_sessions SET csrf_hash = $1 WHERE token_hash = $2', [hash(csrfToken), hash(getCookie(request, sessionCookie))])
        sendJson(response, 200, { email: session.email, csrfToken }, method)
        return
      }

      if (!path.startsWith('/api/v1/admin/')) {
        sendError(response, 404, 'not_found', 'المسار غير موجود.')
        return
      }

      const write = method === 'POST' || method === 'PATCH'
      const session = await requireAdmin(request, response, { write })
      if (!session) return

      if (path === '/api/v1/admin/dashboard' && method === 'GET') {
        const [sales, orderCounts, products, latestOrders, dailySales, topProducts] = await Promise.all([
          pool.query(`SELECT COALESCE(SUM(total_cents) FILTER (WHERE status <> 'cancelled'), 0)::int AS total_cents,
            COUNT(*)::int AS order_count,
            COUNT(*) FILTER (WHERE status <> 'cancelled')::int AS sale_order_count,
            COUNT(*) FILTER (WHERE status = 'new')::int AS new_order_count
            FROM orders WHERE created_at >= date_trunc('day', NOW())`),
          pool.query(`SELECT status, COUNT(*)::int AS count FROM orders WHERE created_at >= NOW() - INTERVAL '7 days' GROUP BY status`),
          pool.query(`SELECT COUNT(*) FILTER (WHERE quantity <= low_stock_threshold)::int AS low_stock_count,
            COUNT(*) FILTER (WHERE quantity = 0)::int AS out_of_stock_count FROM products WHERE active = TRUE`),
          pool.query(`SELECT o.*, c.name AS customer_name, c.phone AS customer_phone FROM orders o
            JOIN customers c ON c.id = o.customer_id ORDER BY o.created_at DESC LIMIT 5`),
          pool.query(`SELECT to_char(created_at, 'Dy') AS label,
            date_trunc('day', created_at) AS day,
            COALESCE(SUM(total_cents) FILTER (WHERE status <> 'cancelled'), 0)::int AS sales_cents,
            COUNT(*) FILTER (WHERE status <> 'cancelled')::int AS orders_count
            FROM orders WHERE created_at >= date_trunc('day', NOW()) - INTERVAL '6 days'
            GROUP BY 1, 2 ORDER BY 2`),
          pool.query(`SELECT item->>'name' AS name,
            SUM((item->>'quantity')::int)::int AS quantity,
            SUM((item->>'quantity')::int * (item->>'unitPriceCents')::int)::int AS revenue_cents
            FROM orders o CROSS JOIN LATERAL jsonb_array_elements(o.items) AS item
            WHERE o.status <> 'cancelled' AND o.created_at >= NOW() - INTERVAL '7 days'
            GROUP BY item->>'name' ORDER BY revenue_cents DESC LIMIT 5`),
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
        return
      }

      if (path === '/api/v1/admin/orders' && method === 'GET') {
        const status = requestUrl.searchParams.get('status')
        const query = requestUrl.searchParams.get('q')?.trim().slice(0, 100) ?? ''
        const { rows } = await pool.query(
          `SELECT o.*, c.name AS customer_name, c.phone AS customer_phone FROM orders o
           JOIN customers c ON c.id = o.customer_id
           WHERE ($1::text IS NULL OR o.status = $1)
           AND ($2 = '' OR o.order_number ILIKE '%' || $2 || '%' OR c.name ILIKE '%' || $2 || '%' OR c.phone ILIKE '%' || $2 || '%')
           ORDER BY o.created_at DESC LIMIT 100`,
          [status || null, query],
        )
        sendJson(response, 200, { orders: rows.map(mapOrder) })
        return
      }

      const orderMatch = path.match(/^\/api\/v1\/admin\/orders\/([0-9a-f-]{36})$/i)
      if (orderMatch && method === 'PATCH') {
        const body = await readJsonBody(request)
        if (!orderStatuses.has(body.status)) {
          sendError(response, 422, 'validation_failed', 'حالة الطلب غير صالحة.')
          return
        }
        const client = await pool.connect()
        try {
          await client.query('BEGIN')
          const existing = await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [orderMatch[1]])
          if (existing.rowCount === 0) {
            await client.query('ROLLBACK')
            sendError(response, 404, 'order_not_found', 'الطلب غير موجود.')
            return
          }
          const current = existing.rows[0]
          if (!allowedOrderTransitions[current.status].has(body.status)) {
            await client.query('ROLLBACK')
            sendError(response, 409, 'invalid_transition', 'لا يمكن نقل الطلب إلى هذه الحالة.')
            return
          }
          if (current.status === 'new' && body.status === 'preparing') {
            for (const item of current.items) {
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
                [randomUUID(), item.productId, -item.quantity, `حجز الطلب ${current.order_number}`, session.email],
              )
            }
            await client.query('UPDATE orders SET inventory_reserved = TRUE WHERE id = $1', [orderMatch[1]])
          }
          if (body.status === 'cancelled' && current.inventory_reserved) {
            for (const item of current.items) {
              await client.query('UPDATE products SET quantity = quantity + $1, updated_at = NOW() WHERE id = $2', [item.quantity, item.productId])
              await client.query(
                'INSERT INTO inventory_movements (id, product_id, delta, reason, actor) VALUES ($1,$2,$3,$4,$5)',
                [randomUUID(), item.productId, item.quantity, `إرجاع مخزون الطلب ${current.order_number}`, session.email],
              )
            }
          }
          await client.query(
            `UPDATE orders SET status = $1, updated_at = NOW(),
             inventory_reserved = CASE WHEN $1 = 'cancelled' THEN FALSE WHEN $1 = 'preparing' THEN TRUE ELSE inventory_reserved END,
             delivery_status = CASE WHEN $1 = 'out_for_delivery' THEN 'in_transit' WHEN $1 = 'delivered' THEN 'delivered' ELSE delivery_status END
             WHERE id = $2`,
            [body.status, orderMatch[1]],
          )
          const order = await client.query(
            'SELECT o.*, c.name AS customer_name, c.phone AS customer_phone FROM orders o JOIN customers c ON c.id = o.customer_id WHERE o.id = $1',
            [orderMatch[1]],
          )
          await client.query('COMMIT')
          sendJson(response, 200, { order: mapOrder(order.rows[0]) })
        } catch (error) {
          await client.query('ROLLBACK')
          throw error
        } finally {
          client.release()
        }
        return
      }

      if (path === '/api/v1/admin/products' && method === 'GET') {
        const { rows } = await pool.query('SELECT * FROM products ORDER BY created_at DESC')
        sendJson(response, 200, { products: rows.map(mapProduct) })
        return
      }

      if (path === '/api/v1/admin/products' && method === 'POST') {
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
          [id, body.sku.trim(), body.name.trim(), body.category.trim(), body.priceCents, body.image ?? '', body.quantity, body.lowStockThreshold],
        )
        sendJson(response, 201, { product: mapProduct(rows[0]) })
        return
      }

      const productMatch = path.match(/^\/api\/v1\/admin\/products\/([0-9a-f-]{36})$/i)
      if (productMatch && method === 'PATCH') {
        const body = await readJsonBody(request)
        if ('quantity' in body) {
          sendError(response, 422, 'validation_failed', 'استخدم تسوية المخزون لتسجيل تغييرات الكمية.')
          return
        }
        const errors = validateProduct(body, { partial: true })
        if (errors.length || Object.keys(body).length === 0) {
          sendError(response, 422, 'validation_failed', errors[0] ?? 'Provide at least one product field.')
          return
        }
        const fields = { sku: 'sku', name: 'name', category: 'category', priceCents: 'price_cents', image: 'image', active: 'active', quantity: 'quantity', lowStockThreshold: 'low_stock_threshold' }
        const updates = Object.entries(fields).filter(([key]) => key in body)
        const values = updates.map(([key]) => key === 'sku' || key === 'name' || key === 'category' ? body[key].trim() : body[key])
        const assignments = updates.map(([, column], index) => `${column} = $${index + 1}`)
        values.push(productMatch[1])
        const { rows } = await pool.query(
          `UPDATE products SET ${assignments.join(', ')}, updated_at = NOW() WHERE id = $${values.length} RETURNING *`,
          values,
        )
        if (!rows[0]) {
          sendError(response, 404, 'product_not_found', 'المنتج غير موجود.')
          return
        }
        sendJson(response, 200, { product: mapProduct(rows[0]) })
        return
      }

      if (path === '/api/v1/admin/inventory' && method === 'GET') {
        const { rows } = await pool.query('SELECT * FROM products ORDER BY quantity ASC, name ASC')
        sendJson(response, 200, { inventory: rows.map(mapProduct) })
        return
      }

      const inventoryMatch = path.match(/^\/api\/v1\/admin\/inventory\/([0-9a-f-]{36})\/adjust$/i)
      if (inventoryMatch && method === 'POST') {
        const body = await readJsonBody(request)
        const errors = [integerField(body.delta, 'delta', { min: -1000000, max: 1000000 }), stringField(body.reason, 'reason', { max: 200 })].filter(Boolean)
        if (errors.length || body.delta === 0) {
          sendError(response, 422, 'validation_failed', errors[0] ?? 'delta cannot be zero.')
          return
        }
        const client = await pool.connect()
        try {
          await client.query('BEGIN')
          const { rows } = await client.query('SELECT * FROM products WHERE id = $1 FOR UPDATE', [inventoryMatch[1]])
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
          await client.query('UPDATE products SET quantity = $1, updated_at = NOW() WHERE id = $2', [nextQuantity, inventoryMatch[1]])
          await client.query(
            'INSERT INTO inventory_movements (id, product_id, delta, reason, actor) VALUES ($1,$2,$3,$4,$5)',
            [randomUUID(), inventoryMatch[1], body.delta, body.reason.trim(), session.email],
          )
          await client.query('COMMIT')
          const updated = await client.query('SELECT * FROM products WHERE id = $1', [inventoryMatch[1]])
          sendJson(response, 200, { product: mapProduct(updated.rows[0]) })
        } catch (error) {
          await client.query('ROLLBACK')
          throw error
        } finally {
          client.release()
        }
        return
      }

      if (path === '/api/v1/admin/customers' && method === 'GET') {
        const { rows } = await pool.query(
          `SELECT c.id, c.name, c.phone, c.created_at, COUNT(o.id)::int AS order_count
           FROM customers c LEFT JOIN orders o ON o.customer_id = c.id
           GROUP BY c.id ORDER BY c.created_at DESC LIMIT 100`,
        )
        sendJson(response, 200, { customers: rows })
        return
      }

      if (path === '/api/v1/admin/inquiries' && method === 'GET') {
        const { rows } = await pool.query(
          `SELECT i.id, i.topic, i.message, i.status, i.created_at, c.name AS customer_name, c.phone AS customer_phone
           FROM inquiries i JOIN customers c ON c.id = i.customer_id ORDER BY i.created_at DESC LIMIT 100`,
        )
        sendJson(response, 200, { inquiries: rows })
        return
      }

      const inquiryMatch = path.match(/^\/api\/v1\/admin\/inquiries\/([0-9a-f-]{36})$/i)
      if (inquiryMatch && method === 'PATCH') {
        const body = await readJsonBody(request)
        if (!['new', 'in_progress', 'resolved', 'closed'].includes(body.status)) {
          sendError(response, 422, 'validation_failed', 'حالة الاستفسار غير صالحة.')
          return
        }
        const result = await pool.query(
          'UPDATE inquiries SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING id, topic, message, status, created_at',
          [body.status, inquiryMatch[1]],
        )
        if (!result.rows[0]) {
          sendError(response, 404, 'inquiry_not_found', 'الاستفسار غير موجود.')
          return
        }
        sendJson(response, 200, { inquiry: result.rows[0] })
        return
      }

      if (path === '/api/v1/admin/reports' && method === 'GET') {
        const [summary, daily, statusCounts, topProducts] = await Promise.all([
          pool.query(
          `SELECT COUNT(*)::int AS orders_count,
           COALESCE(SUM(total_cents) FILTER (WHERE status NOT IN ('cancelled')), 0)::int AS gross_sales_cents,
           COALESCE(SUM(total_cents) FILTER (WHERE payment_status = 'paid'), 0)::int AS paid_sales_cents,
           COUNT(DISTINCT customer_id)::int AS customer_count,
           COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled_count,
           CASE WHEN COUNT(*) FILTER (WHERE status NOT IN ('cancelled')) > 0
             THEN (SUM(total_cents) FILTER (WHERE status NOT IN ('cancelled')) / COUNT(*) FILTER (WHERE status NOT IN ('cancelled')))::int
             ELSE 0 END AS average_order_cents
           FROM orders WHERE created_at >= NOW() - INTERVAL '7 days'`,
          ),
          pool.query(`SELECT to_char(created_at, 'Dy') AS label,
            date_trunc('day', created_at) AS day,
            COALESCE(SUM(total_cents) FILTER (WHERE status <> 'cancelled'), 0)::int AS sales_cents,
            COUNT(*)::int AS orders_count
            FROM orders WHERE created_at >= NOW() - INTERVAL '7 days'
            GROUP BY 1, 2 ORDER BY 2`),
          pool.query(`SELECT status, COUNT(*)::int AS count FROM orders
            WHERE created_at >= NOW() - INTERVAL '7 days' GROUP BY status`),
          pool.query(`SELECT item->>'name' AS name,
            SUM((item->>'quantity')::int)::int AS quantity,
            SUM((item->>'quantity')::int * (item->>'unitPriceCents')::int)::int AS revenue_cents
            FROM orders o CROSS JOIN LATERAL jsonb_array_elements(o.items) AS item
            WHERE o.status <> 'cancelled' AND o.created_at >= NOW() - INTERVAL '7 days'
            GROUP BY item->>'name' ORDER BY revenue_cents DESC LIMIT 5`),
        ])
        sendJson(response, 200, { period: '7d', ...summary.rows[0], daily: daily.rows, statusCounts: statusCounts.rows, topProducts: topProducts.rows })
        return
      }

      if (path === '/api/v1/admin/settings' && method === 'GET') {
        const { rows } = await pool.query('SELECT key, value FROM app_settings')
        const values = Object.fromEntries(rows.map((row) => [row.key, row.value]))
        sendJson(response, 200, {
          settings: values,
          providers: {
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
          },
        })
        return
      }

      if (path === '/api/v1/admin/settings' && method === 'PATCH') {
        const body = await readJsonBody(request)
        if (!body.key || typeof body.key !== 'string' || body.key.length > 80) {
          sendError(response, 422, 'validation_failed', 'مفتاح الإعداد غير صالح.')
          return
        }
        if (!['store', 'payments', 'delivery', 'accounting', 'notifications', 'privacy'].includes(body.key)) {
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
        return
      }

      sendError(response, 404, 'not_found', 'المسار غير موجود.')
    } catch (error) {
      if (error.status) {
        sendError(response, error.status, 'invalid_request', error.message)
      } else if (error.code === '23505') {
        sendError(response, 409, 'duplicate_value', 'القيمة موجودة مسبقاً.')
      } else {
        console.error('API request failed', { requestId: response.getHeader('X-Request-Id'), code: error.code ?? 'unknown' })
        sendError(response, 500, 'internal_error', 'حدث خطأ داخلي. حاول لاحقاً.')
      }
    }
  })

  return server
}

async function startApiServer() {
  const port = Number(process.env.PORT ?? 3001)
  const host = process.env.HOST ?? '127.0.0.1'
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new RangeError('PORT must be an integer between 1 and 65535')
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required to start the operational API')
  if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 14 || !process.env.ADMIN_TOTP_SECRET) {
    throw new Error('Set ADMIN_EMAIL, an ADMIN_PASSWORD of at least 14 characters, and ADMIN_TOTP_SECRET in the server secret store')
  }
  if (process.env.NODE_ENV === 'production' && !process.env.WEB_ORIGIN) {
    throw new Error('WEB_ORIGIN is required in production to restrict credentialed browser access')
  }
  if (process.env.ADMIN_PASSWORD.length > 256) throw new Error('ADMIN_PASSWORD must not exceed 256 characters')
  if (process.env.WEB_ORIGIN && new URL(process.env.WEB_ORIGIN).origin !== process.env.WEB_ORIGIN) {
    throw new Error('WEB_ORIGIN must be an origin without a path or trailing slash')
  }
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
    idleTimeoutMillis: 30000,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: true } : undefined,
  })
  await initializeApiDatabase(pool)
  const server = createApiServer({ pool })
  server.listen(port, host, () => console.info(`Nova API listening on ${host}:${port}`))
  const shutdown = () => server.close(async () => { await pool.end(); process.exit(0) })
  process.once('SIGINT', shutdown)
  process.once('SIGTERM', shutdown)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startApiServer().catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}

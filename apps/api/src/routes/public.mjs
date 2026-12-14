import { randomUUID } from 'node:crypto'
import { API_HEALTH_RESPONSE, API_ROUTES } from '@nova/shared'
import { sendError, sendJson, readJsonBody } from '../lib/http.mjs'
import { mapCatalogProduct } from '../lib/mappers.mjs'
import {
  integerField,
  isValidPhone,
  normalizePhone,
  stringField,
} from '../lib/validation.mjs'

const MAX_ORDER_LINES = 20
const MAX_LINE_QUANTITY = 99

export function createPublicRoutes({ pool }) {
  async function handleHealth(response, method) {
    await pool.query('SELECT 1')
    sendJson(response, 200, { ...API_HEALTH_RESPONSE, database: 'connected' }, method)
  }

  async function handleCatalog(response, method) {
    const { rows } = await pool.query(
      'SELECT id, sku, name, category, price_cents, image, quantity FROM products WHERE active = TRUE ORDER BY created_at DESC',
    )
    sendJson(response, 200, { mode: 'live', products: rows.map(mapCatalogProduct) }, method)
  }

  async function handleCreateOrder(request, response) {
    const body = await readJsonBody(request)
    const nameError = stringField(body.customerName, 'customerName', { max: 120 })
    const phoneError = stringField(body.phone, 'phone', { min: 8, max: 24 })
    if (
      nameError ||
      phoneError ||
      body.privacyConsent !== true ||
      !Array.isArray(body.items) ||
      body.items.length < 1 ||
      body.items.length > MAX_ORDER_LINES
    ) {
      sendError(
        response,
        422,
        'validation_failed',
        nameError ?? phoneError ?? 'يرجى الموافقة على سياسة الخصوصية وإضافة منتجات صالحة.',
      )
      return
    }

    const phone = normalizePhone(body.phone)
    if (!isValidPhone(phone)) {
      sendError(response, 422, 'validation_failed', 'رقم الهاتف غير صالح.')
      return
    }

    const lineItems = new Map()
    for (const item of body.items) {
      if (
        !item ||
        typeof item !== 'object' ||
        !/^[0-9a-f-]{36}$/i.test(item.productId) ||
        integerField(item.quantity, 'quantity', { min: 1, max: MAX_LINE_QUANTITY })
      ) {
        sendError(response, 422, 'validation_failed', 'تحتوي السلة على منتج أو كمية غير صالحة.')
        return
      }
      lineItems.set(item.productId, (lineItems.get(item.productId) ?? 0) + item.quantity)
    }
    if ([...lineItems.values()].some((quantity) => quantity > MAX_LINE_QUANTITY)) {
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
      const totalCents = items.reduce(
        (sum, item) => sum + item.quantity * item.unitPriceCents,
        0,
      )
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
        `INSERT INTO orders (id, order_number, customer_id, total_cents, status)
         VALUES ($1,$2,$3,$4,'new')
         RETURNING id, order_number, total_cents, status, payment_status, delivery_status, created_at`,
        [
          randomUUID(),
          orderNumber,
          customerResult.rows[0].id,
          totalCents,
        ],
      )
      await client.query(
        `INSERT INTO order_items (
          order_id, line_number, product_id, sku, name, quantity, unit_price_cents
        )
        SELECT $1, item.ordinality::INTEGER, (item.value->>'productId')::UUID,
          item.value->>'sku', item.value->>'name', (item.value->>'quantity')::INTEGER,
          (item.value->>'unitPriceCents')::INTEGER
        FROM jsonb_array_elements($2::jsonb) WITH ORDINALITY AS item(value, ordinality)`,
        [rows[0].id, JSON.stringify(items)],
      )
      await client.query('COMMIT')
      sendJson(response, 201, {
        order: { ...rows[0], items },
        notice: 'تم تسجيل طلبك المبدئي؛ الدفع والتوصيل غير متصلين بعد، وسيتواصل المتجر لتأكيده.',
      })
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  async function handleCreateInquiry(request, response) {
    const body = await readJsonBody(request)
    const errors = [
      stringField(body.customerName, 'customerName', { max: 120 }),
      stringField(body.phone, 'phone', { min: 8, max: 24 }),
      stringField(body.topic, 'topic', { max: 120 }),
      stringField(body.message, 'message', { max: 2000 }),
    ].filter(Boolean)
    if (errors.length || body.privacyConsent !== true) {
      sendError(
        response,
        422,
        'validation_failed',
        errors[0] ?? 'الموافقة على سياسة الخصوصية مطلوبة.',
      )
      return
    }

    const phone = normalizePhone(body.phone)
    if (!isValidPhone(phone)) {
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
      sendJson(response, 201, {
        inquiry: rows[0],
        notice: 'تم تسجيل استفسارك، وسيتواصل معك فريق المتجر.',
      })
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  return {
    async handle({ request, response, method, path }) {
      if (path === API_ROUTES.health && (method === 'GET' || method === 'HEAD')) {
        await handleHealth(response, method)
        return true
      }
      if (path === API_ROUTES.catalog && (method === 'GET' || method === 'HEAD')) {
        await handleCatalog(response, method)
        return true
      }
      if (path === '/api/v1/orders' && method === 'POST') {
        await handleCreateOrder(request, response)
        return true
      }
      if (path === '/api/v1/inquiries' && method === 'POST') {
        await handleCreateInquiry(request, response)
        return true
      }
      return false
    },
  }
}

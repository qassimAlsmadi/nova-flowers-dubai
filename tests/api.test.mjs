import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import {
  API_HEALTH_RESPONSE,
  API_ROUTES,
  DEMO_PRODUCTS,
} from '@nova/shared'
import { createApiServer } from '../apps/api/src/server.mjs'

let server
let baseUrl

before(async () => {
  server = createApiServer()
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  baseUrl = `http://127.0.0.1:${address.port}`
})

after(async () => {
  if (server?.listening) {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve())
    })
  }
})

test('health endpoint returns the shared API status and security headers', async () => {
  const response = await fetch(`${baseUrl}${API_ROUTES.health}`)

  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), API_HEALTH_RESPONSE)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
  assert.equal(response.headers.get('x-frame-options'), 'DENY')
})

test('catalog endpoint serves the shared demo products only', async () => {
  const response = await fetch(`${baseUrl}${API_ROUTES.catalog}`)

  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { mode: 'demo', products: DEMO_PRODUCTS })
})

test('write methods are rejected and do not create an order endpoint', async () => {
  const response = await fetch(`${baseUrl}/api/v1/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ customer: 'sample' }),
  })

  assert.equal(response.status, 405)
  assert.equal(response.headers.get('allow'), 'GET, HEAD')
})

test('unknown paths return a generic not-found response', async () => {
  const response = await fetch(`${baseUrl}/api/v1/private-data`)

  assert.equal(response.status, 404)
  assert.deepEqual(await response.json(), { error: 'Not found' })
})

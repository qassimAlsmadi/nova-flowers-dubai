import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEMO_PRODUCTS, PRODUCT_CATEGORIES, formatAED } from '@nova/shared'

test('demo products use known categories and unique identifiers', () => {
  const ids = DEMO_PRODUCTS.map((product) => product.id)

  assert.equal(new Set(ids).size, ids.length)
  assert.ok(DEMO_PRODUCTS.every((product) => PRODUCT_CATEGORIES.includes(product.category)))
})

test('AED formatter includes the UAE currency marker', () => {
  assert.match(formatAED(49), /د\.إ/)
})

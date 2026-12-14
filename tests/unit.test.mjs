import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { test } from 'node:test'
import { readServerConfig } from '../apps/api/src/config.mjs'
import {
  ALLOWED_ORDER_TRANSITIONS,
  INQUIRY_STATUSES,
  ORDER_STATUSES,
} from '../apps/api/src/domain/orders.mjs'
import {
  decodeBase32,
  sha256,
  verifyPassword,
  createPasswordDigest,
  verifyTotp,
} from '../apps/api/src/lib/crypto.mjs'
import {
  integerField,
  isValidPhone,
  normalizePhone,
  stringField,
  validateProduct,
} from '../apps/api/src/lib/validation.mjs'

const SECRET = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP'

function totpFor(secret, timestamp) {
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(Math.floor(timestamp / 30000)))
  const digest = createHmac('sha1', decodeBase32(secret)).update(counter).digest()
  const offset = digest[digest.length - 1] & 0x0f
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(6, '0')
}

test('TOTP accepts the current step and rejects malformed codes', () => {
  const now = 1_700_000_000_000
  assert.equal(verifyTotp(SECRET, totpFor(SECRET, now), now), Math.floor(now / 30000))
  assert.equal(verifyTotp(SECRET, '12345', now), null)
  assert.equal(verifyTotp(SECRET, '000000', now + 30 * 30000), null)
  assert.throws(() => decodeBase32('not-base32!'), TypeError)
})

test('password digests never match a different password', async () => {
  const digest = createPasswordDigest('a-very-long-test-password')
  assert.equal(await verifyPassword('a-very-long-test-password', digest.salt, digest.hash), true)
  assert.equal(await verifyPassword('a-different-password', digest.salt, digest.hash), false)
  assert.equal(sha256('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
})

test('product validation rejects bad prices and accepts a complete product', () => {
  const valid = {
    sku: 'ROSE-01',
    name: 'باقة ورد',
    category: 'باقات',
    priceCents: 4900,
    quantity: 3,
    lowStockThreshold: 1,
  }
  assert.deepEqual(validateProduct(valid), [])
  assert.ok(validateProduct({ ...valid, priceCents: -1 }).length > 0)
  assert.ok(validateProduct({ ...valid, quantity: 1.5 }).length > 0)
  assert.ok(validateProduct({ ...valid, active: 'yes' }).length > 0)
  assert.deepEqual(validateProduct({ name: 'x' }, { partial: true }), [])
})

test('field helpers and phone normalization enforce UAE-compatible input', () => {
  assert.equal(stringField('  hello  ', 'name'), null)
  assert.notEqual(stringField('', 'name'), null)
  assert.notEqual(stringField(42, 'name'), null)
  assert.equal(integerField(10, 'quantity'), null)
  assert.notEqual(integerField(1.5, 'quantity'), null)
  assert.equal(normalizePhone('+971 (50) 123-4567'), '+971501234567')
  assert.equal(isValidPhone('+971501234567'), true)
  assert.equal(isValidPhone('123'), false)
})

test('order state machine is closed and every status is reachable or terminal', () => {
  assert.equal(new Set(ORDER_STATUSES).size, ORDER_STATUSES.length)
  assert.deepEqual(Object.keys(ALLOWED_ORDER_TRANSITIONS).sort(), [...ORDER_STATUSES].sort())
  for (const status of ORDER_STATUSES) {
    for (const next of ALLOWED_ORDER_TRANSITIONS[status]) {
      assert.ok(ORDER_STATUSES.includes(next), `${status} cannot move to unknown ${next}`)
    }
  }
  assert.deepEqual([...ALLOWED_ORDER_TRANSITIONS.delivered], [])
  assert.deepEqual([...ALLOWED_ORDER_TRANSITIONS.cancelled], [])
  assert.deepEqual([...INQUIRY_STATUSES], ['new', 'in_progress', 'resolved', 'closed'])
})

test('server configuration fails fast without required secrets', () => {
  assert.throws(() => readServerConfig({}), /DATABASE_URL/)
  assert.throws(
    () => readServerConfig({ DATABASE_URL: 'postgres://local/test' }),
    /ADMIN_EMAIL/,
  )
  const config = readServerConfig({
    DATABASE_URL: 'postgres://local/test',
    ADMIN_EMAIL: 'admin@example.test',
    ADMIN_PASSWORD: 'long-enough-password',
    ADMIN_TOTP_SECRET: SECRET,
    NODE_ENV: 'development',
  })
  assert.equal(config.port, 3001)
  assert.equal(config.host, '127.0.0.1')
  assert.equal(config.secureCookies, false)
  assert.throws(
    () => readServerConfig({
      DATABASE_URL: 'postgres://local/test',
      ADMIN_EMAIL: 'admin@example.test',
      ADMIN_PASSWORD: 'long-enough-password',
      ADMIN_TOTP_SECRET: SECRET,
      WEB_ORIGIN: 'https://example.test/',
    }),
    /WEB_ORIGIN/,
  )
})

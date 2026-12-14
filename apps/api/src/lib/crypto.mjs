import {
  createHash,
  createHmac,
  randomBytes,
  scrypt as scryptCallback,
  scryptSync,
  timingSafeEqual,
} from 'node:crypto'
import { promisify } from 'node:util'

const scrypt = promisify(scryptCallback)
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const TOTP_PERIOD_MS = 30000

export function decodeBase32(value) {
  if (typeof value !== 'string' || !/^[A-Z2-7]{32,64}$/i.test(value)) {
    throw new TypeError('ADMIN_TOTP_SECRET must be a 32-64 character base32 secret')
  }
  let bits = ''
  for (const character of value.toUpperCase()) {
    bits += BASE32_ALPHABET.indexOf(character).toString(2).padStart(5, '0')
  }
  const bytes = []
  for (let offset = 0; offset + 8 <= bits.length; offset += 8) {
    bytes.push(Number.parseInt(bits.slice(offset, offset + 8), 2))
  }
  return Buffer.from(bytes)
}

export function safeEqual(left, right) {
  const leftBuffer = Buffer.from(left)
  const rightBuffer = Buffer.from(right)
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer)
}

export function verifyTotp(secret, token, timestamp = Date.now()) {
  if (typeof token !== 'string' || !/^[0-9]{6}$/.test(token)) return null
  const key = decodeBase32(secret)
  const counter = Math.floor(timestamp / TOTP_PERIOD_MS)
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

export function sha256(value) {
  return createHash('sha256').update(value).digest('hex')
}

export function createPasswordDigest(password) {
  const salt = randomBytes(16)
  return { salt, hash: scryptSync(password, salt, 64) }
}

export async function verifyPassword(password, salt, expectedHash) {
  const submittedHash = await scrypt(password.slice(0, 256), salt, 64)
  return timingSafeEqual(submittedHash, expectedHash)
}

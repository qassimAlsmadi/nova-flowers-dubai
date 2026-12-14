import {
  createHash,
  randomBytes,
  scrypt as scryptCallback,
  scryptSync,
  timingSafeEqual,
} from 'node:crypto'
import { promisify } from 'node:util'

const scrypt = promisify(scryptCallback)

export function safeEqual(left, right) {
  const leftBuffer = Buffer.from(left)
  const rightBuffer = Buffer.from(right)
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer)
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

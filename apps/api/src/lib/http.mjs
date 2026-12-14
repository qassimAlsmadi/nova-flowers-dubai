import { randomUUID } from 'node:crypto'

export const SESSION_COOKIE = 'nova_admin_session'
export const MAX_BODY_BYTES = 32 * 1024

export function setCommonHeaders(response, secureCookies) {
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

export function sendJson(response, statusCode, payload, method = 'GET') {
  response.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' })
  response.end(method === 'HEAD' ? undefined : JSON.stringify(payload))
}

export function sendError(response, status, code, message) {
  sendJson(response, status, { error: { code, message } })
}

function cookieOptions(secureCookies, maxAge = 0) {
  const sameSite = secureCookies ? 'None' : 'Lax'
  const secure = secureCookies ? '; Secure' : ''
  return `HttpOnly; Path=/api/v1/admin; SameSite=${sameSite}; Max-Age=${maxAge}${secure}`
}

export function setSessionCookie(response, token, secureCookies, maxAge = 0) {
  const value = maxAge > 0
    ? `${SESSION_COOKIE}=${token}; ${cookieOptions(secureCookies, maxAge)}`
    : `${SESSION_COOKIE}=; ${cookieOptions(secureCookies)}`
  response.setHeader('Set-Cookie', value)
}

export function getCookie(request, name) {
  const header = request.headers.cookie
  if (!header) return ''
  for (const part of header.split(';')) {
    const [key, ...value] = part.trim().split('=')
    if (key === name) return value.join('=')
  }
  return ''
}

export async function readJsonBody(request, { maxBytes = MAX_BODY_BYTES } = {}) {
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
    if (size > maxBytes) {
      const error = new Error('Request body is too large')
      error.status = 413
      throw error
    }
    chunks.push(chunk)
  }

  try {
    const value = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (!value || Array.isArray(value) || typeof value !== 'object') {
      throw new TypeError('Expected a JSON object')
    }
    return value
  } catch {
    const error = new Error('Request body must be a valid JSON object')
    error.status = 400
    throw error
  }
}

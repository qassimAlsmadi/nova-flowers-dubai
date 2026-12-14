import { createServer } from 'node:http'
import { sendError, setCommonHeaders } from './lib/http.mjs'
import { createAdminRoutes } from './routes/admin.mjs'
import { createPublicRoutes } from './routes/public.mjs'

const ALLOWED_METHODS = new Set(['GET', 'HEAD', 'POST', 'PATCH'])
const ALLOW_METHOD_HEADER = 'GET, HEAD, POST, PATCH, OPTIONS'

export function createApiServer({
  pool,
  adminEmail = process.env.ADMIN_EMAIL,
  adminPassword = process.env.ADMIN_PASSWORD,
  adminTotpSecret = process.env.ADMIN_TOTP_SECRET,
  webOrigin = process.env.WEB_ORIGIN ??
    (process.env.NODE_ENV === 'production' ? undefined : 'http://localhost:5173'),
  secureCookies = process.env.NODE_ENV === 'production',
  clock = Date.now,
} = {}) {
  if (!pool) throw new TypeError('A PostgreSQL pool is required')

  const publicRoutes = createPublicRoutes({ pool })
  const adminRoutes = createAdminRoutes({
    pool,
    adminEmail,
    adminPassword,
    adminTotpSecret,
    secureCookies,
    clock,
  })

  return createServer(async (request, response) => {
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
    if (!ALLOWED_METHODS.has(method)) {
      response.setHeader('Allow', ALLOW_METHOD_HEADER)
      sendError(response, 405, 'method_not_allowed', 'الطريقة غير مدعومة.')
      return
    }

    const context = {
      request,
      response,
      method,
      path: requestUrl.pathname,
      url: requestUrl,
    }

    try {
      if (await publicRoutes.handle(context)) return
      if (await adminRoutes.handle(context)) return
      sendError(response, 404, 'not_found', 'المسار غير موجود.')
    } catch (error) {
      if (error.status) {
        sendError(response, error.status, 'invalid_request', error.message)
      } else if (error.code === '23505') {
        sendError(response, 409, 'duplicate_value', 'القيمة موجودة مسبقاً.')
      } else {
        console.error('API request failed', {
          requestId: response.getHeader('X-Request-Id'),
          code: error.code ?? 'unknown',
        })
        sendError(response, 500, 'internal_error', 'حدث خطأ داخلي. حاول لاحقاً.')
      }
    }
  })
}

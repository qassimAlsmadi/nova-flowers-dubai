import { createServer } from 'node:http'
import { pathToFileURL } from 'node:url'
import {
  API_HEALTH_RESPONSE,
  API_ROUTES,
  DEMO_PRODUCTS,
} from '@nova/shared'

const responseHeaders = {
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'Content-Type': 'application/json; charset=utf-8',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
}

function sendJson(response, statusCode, payload, method) {
  response.writeHead(statusCode, responseHeaders)
  response.end(method === 'HEAD' ? undefined : JSON.stringify(payload))
}

export function createApiServer() {
  return createServer((request, response) => {
    const requestUrl = new URL(request.url ?? '/', 'http://localhost')
    const method = request.method ?? 'GET'

    if (method !== 'GET' && method !== 'HEAD') {
      response.setHeader('Allow', 'GET, HEAD')
      sendJson(response, 405, { error: 'Method not allowed' }, method)
      return
    }

    if (requestUrl.pathname === API_ROUTES.health) {
      sendJson(response, 200, API_HEALTH_RESPONSE, method)
      return
    }

    if (requestUrl.pathname === API_ROUTES.catalog) {
      sendJson(response, 200, { mode: 'demo', products: DEMO_PRODUCTS }, method)
      return
    }

    sendJson(response, 404, { error: 'Not found' }, method)
  })
}

function startApiServer() {
  const port = Number(process.env.PORT ?? 3001)
  const host = process.env.HOST ?? '127.0.0.1'

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new RangeError('PORT must be an integer between 1 and 65535')
  }

  const server = createApiServer()
  server.listen(port, host, () => {
    console.info(`Nova demo API listening on http://${host}:${port}`)
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startApiServer()
}

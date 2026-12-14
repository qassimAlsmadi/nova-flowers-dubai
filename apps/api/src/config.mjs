export function readServerConfig(env = process.env) {
  const port = Number(env.PORT ?? 3001)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new RangeError('PORT must be an integer between 1 and 65535')
  }
  if (!env.DATABASE_URL) {
    throw new Error('DATABASE_URL is required to start the operational API')
  }
  if (
    !env.ADMIN_EMAIL ||
    !env.ADMIN_PASSWORD ||
    env.ADMIN_PASSWORD.length < 14 ||
    !env.ADMIN_TOTP_SECRET
  ) {
    throw new Error(
      'Set ADMIN_EMAIL, an ADMIN_PASSWORD of at least 14 characters, and ADMIN_TOTP_SECRET in the server secret store',
    )
  }
  if (env.ADMIN_PASSWORD.length > 256) {
    throw new Error('ADMIN_PASSWORD must not exceed 256 characters')
  }
  if (env.NODE_ENV === 'production' && !env.WEB_ORIGIN) {
    throw new Error('WEB_ORIGIN is required in production to restrict credentialed browser access')
  }
  if (env.WEB_ORIGIN && new URL(env.WEB_ORIGIN).origin !== env.WEB_ORIGIN) {
    throw new Error('WEB_ORIGIN must be an origin without a path or trailing slash')
  }

  const isProduction = env.NODE_ENV === 'production'
  return {
    port,
    host: env.HOST ?? '127.0.0.1',
    databaseUrl: env.DATABASE_URL,
    adminEmail: env.ADMIN_EMAIL,
    adminPassword: env.ADMIN_PASSWORD,
    adminTotpSecret: env.ADMIN_TOTP_SECRET,
    webOrigin: env.WEB_ORIGIN,
    secureCookies: isProduction,
    databaseSsl: isProduction,
    isProduction,
  }
}

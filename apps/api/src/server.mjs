import { pathToFileURL } from 'node:url'
import { createApiServer } from './app.mjs'
import { readServerConfig } from './config.mjs'
import { createDatabasePool, initializeApiDatabase } from './db.mjs'

export async function startApiServer(env = process.env) {
  const config = readServerConfig(env)
  const pool = createDatabasePool({
    connectionString: config.databaseUrl,
    ssl: config.databaseSsl,
  })

  await initializeApiDatabase(pool)
  const server = createApiServer({
    pool,
    adminEmail: config.adminEmail,
    adminPassword: config.adminPassword,
    adminTotpSecret: config.adminTotpSecret,
    webOrigin: config.webOrigin,
    secureCookies: config.secureCookies,
  })

  server.listen(config.port, config.host, () => {
    console.info(`Nova API listening on ${config.host}:${config.port}`)
  })

  const shutdown = () => server.close(async () => {
    await pool.end()
    process.exit(0)
  })
  process.once('SIGINT', shutdown)
  process.once('SIGTERM', shutdown)

  return server
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startApiServer().catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}

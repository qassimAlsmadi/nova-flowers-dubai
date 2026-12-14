import { readFile } from 'node:fs/promises'
import { Pool } from 'pg'

const schemaUrl = new URL('./schema.sql', import.meta.url)
const migrations = [
  { version: 1, url: new URL('./migrations/001_normalize_order_items.sql', import.meta.url) },
  { version: 2, url: new URL('./migrations/002_remove_admin_totp.sql', import.meta.url) },
]
const migrationLockId = 2026040801

export async function initializeApiDatabase(pool) {
  const schema = await readFile(schemaUrl, 'utf8')
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('SELECT pg_advisory_xact_lock($1::bigint)', [migrationLockId])
    await client.query(schema)
    for (const migration of migrations) {
      const applied = await client.query(
        'SELECT 1 FROM schema_migrations WHERE version = $1',
        [migration.version],
      )
      if (applied.rowCount) continue

      const sql = await readFile(migration.url, 'utf8')
      await client.query(sql)
      await client.query('INSERT INTO schema_migrations (version) VALUES ($1)', [migration.version])
    }
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export function createDatabasePool({ connectionString, ssl = false, max = 10 }) {
  return new Pool({
    connectionString,
    max,
    idleTimeoutMillis: 30000,
    ssl: ssl ? { rejectUnauthorized: true } : undefined,
  })
}

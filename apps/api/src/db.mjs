import { readFile } from 'node:fs/promises'
import { Pool } from 'pg'

const schemaUrl = new URL('./schema.sql', import.meta.url)

export async function initializeApiDatabase(pool) {
  const schema = await readFile(schemaUrl, 'utf8')
  await pool.query(schema)
}

export function createDatabasePool({ connectionString, ssl = false, max = 10 }) {
  return new Pool({
    connectionString,
    max,
    idleTimeoutMillis: 30000,
    ssl: ssl ? { rejectUnauthorized: true } : undefined,
  })
}

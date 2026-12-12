import { readFile, writeFile } from 'node:fs/promises'

const sourcePath = new URL('../apps/web/public/_headers', import.meta.url)
const outputPath = new URL('../apps/web/dist/_headers', import.meta.url)
const configuredApiBase = process.env.VITE_API_BASE_URL
let apiOrigin = ''

if (configuredApiBase) {
  const parsed = new URL(configuredApiBase)
  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) {
    throw new TypeError('VITE_API_BASE_URL must be a public HTTP(S) URL without credentials')
  }
  apiOrigin = parsed.origin
}

const source = await readFile(sourcePath, 'utf8')
const configured = source.replace("connect-src 'self';", `connect-src 'self'${apiOrigin ? ` ${apiOrigin}` : ''};`)
if (configured === source && apiOrigin) throw new Error('Could not update the Content-Security-Policy connect-src directive')
await writeFile(outputPath, configured)

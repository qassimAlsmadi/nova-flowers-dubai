import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'

const dist = new URL('../apps/web/dist/', import.meta.url)
const indexUrl = new URL('index.html', dist)
const index = await readFile(indexUrl, 'utf8')

await mkdir(new URL('admin/', dist), { recursive: true })
await writeFile(new URL('admin/index.html', dist), index)
await copyFile(indexUrl, new URL('404.html', dist))

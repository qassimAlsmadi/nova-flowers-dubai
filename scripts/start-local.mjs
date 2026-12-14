import { execFileSync, spawn, spawnSync } from 'node:child_process'

const containerName = 'nova-pg-local'
const databaseUrl = 'postgres://nova_test:nova_test@127.0.0.1:55435/nova_test'
const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm'
const children = []
let shuttingDown = false

function runDocker(args, options = {}) {
  return execFileSync('docker', args, {
    encoding: 'utf8',
    stdio: options.capture ? 'pipe' : 'inherit',
  })
}

function startDatabase() {
  const exists = spawnSync('docker', ['inspect', containerName], { stdio: 'ignore' }).status === 0
  if (exists) {
    runDocker(['start', containerName])
  } else {
    runDocker([
      'run',
      '--rm',
      '-d',
      '--name',
      containerName,
      '-e',
      'POSTGRES_USER=nova_test',
      '-e',
      'POSTGRES_PASSWORD=nova_test',
      '-e',
      'POSTGRES_DB=nova_test',
      '-p',
      '127.0.0.1:55435:5432',
      'postgres:17-alpine',
    ])
  }

  for (let attempt = 0; attempt < 30; attempt += 1) {
    const ready = spawnSync(
      'docker',
      ['exec', containerName, 'pg_isready', '-U', 'nova_test', '-d', 'nova_test'],
      { stdio: 'ignore' },
    )
    if (ready.status === 0) return
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500)
  }
  throw new Error('PostgreSQL did not become ready within 15 seconds.')
}

function spawnProcess(args, env) {
  const child = spawn(npmCommand, args, {
    cwd: new URL('..', import.meta.url),
    env,
    stdio: 'inherit',
    detached: process.platform !== 'win32',
  })
  children.push(child)
  child.once('exit', (code) => {
    if (!shuttingDown && code !== 0) {
      console.error(`Local process exited with code ${code}.`)
      shutdown(code ?? 1)
    }
  })
}

function shutdown(exitCode = 0) {
  if (shuttingDown) return
  shuttingDown = true
  for (const child of children) {
    if (child.exitCode === null) {
      try {
        if (process.platform === 'win32') child.kill()
        else process.kill(-child.pid, 'SIGTERM')
      } catch {
        // The process may already have stopped.
      }
    }
  }
  try {
    runDocker(['stop', containerName])
  } catch {
    // The container may already have stopped.
  }
  process.exitCode = exitCode
}

process.once('SIGINT', () => shutdown(0))
process.once('SIGTERM', () => shutdown(0))

try {
  startDatabase()
  const env = {
    ...process.env,
    DATABASE_URL: databaseUrl,
    ADMIN_EMAIL: 'admin@example.test',
    ADMIN_PASSWORD: 'ci-test-password-with-sufficient-length',
    WEB_ORIGIN: 'http://127.0.0.1:5173',
    HOST: '127.0.0.1',
    PORT: '3001',
  }
  const testResult = spawnSync(npmCommand, ['test'], {
    cwd: new URL('..', import.meta.url),
    env,
    stdio: 'inherit',
  })
  if (testResult.status !== 0) throw new Error('Local test data setup failed.')

  spawnProcess(['run', 'dev:api'], env)
  spawnProcess(['run', 'dev', '--workspace', '@nova/web', '--', '--host', '127.0.0.1', '--port', '5173'], env)
  console.info('Storefront: http://127.0.0.1:5173/')
  console.info('Admin: http://127.0.0.1:5173/admin')
  console.info('Email: admin@example.test')
  console.info('Password: ci-test-password-with-sufficient-length')
  console.info('Press Ctrl+C to stop.')
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  shutdown(1)
}

import 'dotenv/config'
import { createApp } from './app.js'
import { env } from './config/env.js'
import { pool } from './config/database.js'
import { initAuditDb } from './services/audit/auditService.js'

const app = createApp()

await initAuditDb()

const server = app.listen(env.port, () => {
  console.log(`Server listening on http://localhost:${env.port}`)
})

async function shutdown() {
  server.close()
  await pool.end()
  process.exit(0)
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)

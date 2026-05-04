import pg from 'pg'
import { env } from './env.js'

const { Pool } = pg

const ssl = env.databaseSsl
  ? { rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== 'false' }
  : undefined

export const pool = new Pool({
  connectionString: env.databaseUrl || undefined,
  ssl,
})

import { pool } from '../../config/database.js'

export async function initAuditDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      action_type VARCHAR(64) NOT NULL,
      metadata JSONB,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS idx_audit_logs_action_type ON audit_logs(action_type);
    CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);
  `)
}

export async function logAudit(clientOrPool, { userId = null, actionType, metadata = {} }) {
  try {
    const query = `
      INSERT INTO audit_logs (user_id, action_type, metadata)
      VALUES ($1, $2, $3)
    `
    const values = [userId, actionType, JSON.stringify(metadata)]
    await clientOrPool.query(query, values)
  } catch (err) {
    console.error('Audit Log Error:', err)
  }
}

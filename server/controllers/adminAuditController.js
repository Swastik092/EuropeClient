import { pool } from '../config/database.js'
import { assertAdminConfigSecret } from '../utils/adminConfigAuth.js'

export async function getAuditLogs(req, res, next) {
  try {
    assertAdminConfigSecret(req)
    
    const { limit = 50, offset = 0, actionType, userId } = req.query
    
    let query = `
      SELECT a.id, a.action_type, a.metadata, a.created_at, a.user_id,
             u.full_name as user_name, u.email as user_email
      FROM audit_logs a
      LEFT JOIN users u ON a.user_id = u.id
      WHERE 1=1
    `
    const values = []
    let paramIndex = 1
    
    if (actionType) {
      query += ` AND a.action_type = $${paramIndex++}`
      values.push(actionType)
    }
    if (userId) {
      query += ` AND a.user_id = $${paramIndex++}`
      values.push(userId)
    }
    
    query += ` ORDER BY a.created_at DESC LIMIT $${paramIndex++} OFFSET $${paramIndex++}`
    values.push(parseInt(limit, 10))
    values.push(parseInt(offset, 10))
    
    const { rows } = await pool.query(query, values)
    res.status(200).json({ logs: rows })
  } catch (err) {
    next(err)
  }
}

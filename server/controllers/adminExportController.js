import { pool } from '../config/database.js'
import { assertAdminConfigSecret } from '../utils/adminConfigAuth.js'

export async function getExportData(req, res, next) {
  try {
    assertAdminConfigSecret(req)

    const { resource } = req.params
    const { startDate, endDate, userId } = req.query

    let query = ''
    let values = []
    let paramIndex = 1

    const addDateFilter = (column) => {
      let filter = ''
      if (startDate) {
        filter += ` AND ${column} >= $${paramIndex++}`
        values.push(startDate)
      }
      if (endDate) {
        filter += ` AND ${column} <= $${paramIndex++}::timestamp + interval '1 day' - interval '1 second'`
        values.push(endDate)
      }
      return filter
    }

    const addUserFilter = (column) => {
      if (userId) {
        const filter = ` AND ${column} = $${paramIndex++}`
        values.push(userId)
        return filter
      }
      return ''
    }

    switch (resource) {
      case 'members':
        query = `
          SELECT u.id, u.email, u.full_name, u.role, u.booking_blocked, u.created_at as joined_date,
                 p.status as plan_status, pl.name as plan_name
          FROM users u
          LEFT JOIN user_plans p ON u.id = p.user_id AND p.status = 'active'
          LEFT JOIN plans pl ON p.plan_id = pl.id
          WHERE u.role = 'member'
        `
        query += addDateFilter('u.created_at')
        query += addUserFilter('u.id')
        query += ` ORDER BY u.created_at DESC`
        break

      case 'bookings':
        query = `
          SELECT b.id, b.status, b.booking_source, b.guest_email, b.guest_full_name, b.created_at as booked_on,
                 u.full_name as member_name, u.email as member_email,
                 c.title as class_title, c.starts_at as class_starts_at
          FROM bookings b
          LEFT JOIN users u ON b.user_id = u.id
          LEFT JOIN classes c ON b.class_id = c.id
          WHERE 1=1
        `
        query += addDateFilter('b.created_at')
        query += addUserFilter('b.user_id')
        query += ` ORDER BY b.created_at DESC`
        break

      case 'attendance':
        query = `
          SELECT a.id, a.verdict, a.recorded_at,
                 u.full_name as member_name, u.email as member_email,
                 c.title as class_title, c.starts_at as class_time,
                 coach.full_name as coach_name
          FROM attendance_logs a
          LEFT JOIN users u ON a.member_user_id = u.id
          LEFT JOIN classes c ON a.class_id = c.id
          LEFT JOIN users coach ON a.coach_user_id = coach.id
          WHERE 1=1
        `
        query += addDateFilter('a.recorded_at')
        query += addUserFilter('a.member_user_id')
        query += ` ORDER BY a.recorded_at DESC`
        break

      case 'payments':
        query = `
          SELECT p.id, p.status, p.amount_cents, p.description, p.created_at as payment_date,
                 u.full_name as member_name, u.email as member_email
          FROM payments p
          LEFT JOIN users u ON p.user_id = u.id
          WHERE 1=1
        `
        query += addDateFilter('p.created_at')
        query += addUserFilter('p.user_id')
        query += ` ORDER BY p.created_at DESC`
        break

      case 'credits':
        query = `
          SELECT cr.id, cr.sessions_remaining, cr.expires_at, cr.created_at as issued_date,
                 u.full_name as member_name, u.email as member_email,
                 pkg.name as package_name, pl.name as plan_name
          FROM credits cr
          LEFT JOIN users u ON cr.user_id = u.id
          LEFT JOIN credit_packages pkg ON cr.package_id = pkg.id
          LEFT JOIN plans pl ON cr.plan_id = pl.id
          WHERE 1=1
        `
        query += addDateFilter('cr.created_at')
        query += addUserFilter('cr.user_id')
        query += ` ORDER BY cr.created_at DESC`
        break

      default:
        return res.status(400).json({ error: { message: 'Invalid export resource.' } })
    }

    const { rows } = await pool.query(query, values)
    return res.status(200).json({ data: rows })
  } catch (err) {
    next(err)
  }
}

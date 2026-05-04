import { pool } from '../config/database.js'
import { assertAdminConfigSecret } from '../utils/adminConfigAuth.js'
import bcrypt from 'bcryptjs'

export async function importData(req, res, next) {
  try {
    assertAdminConfigSecret(req)

    const { resource } = req.params
    const { records } = req.body

    if (!Array.isArray(records)) {
      return res.status(400).json({ error: { message: 'Records must be an array.' } })
    }

    const results = {
      successful: 0,
      failed: 0,
      errors: []
    }

    const randomPasswordHash = await bcrypt.hash(Math.random().toString(), 10)

    for (let i = 0; i < records.length; i++) {
      const rec = records[i]
      try {
        switch (resource) {
          case 'members': {
            const email = rec.email?.toString().trim()
            const fullName = rec.full_name?.toString().trim() || rec.fullName?.toString().trim() || null
            if (!email) throw new Error('Missing required field: email')

            // Insert or update
            await pool.query(
              `INSERT INTO users (email, password_hash, full_name, role)
               VALUES ($1, $2, $3, 'member')
               ON CONFLICT (email) DO UPDATE 
               SET full_name = COALESCE(EXCLUDED.full_name, users.full_name)`,
              [email, randomPasswordHash, fullName]
            )
            results.successful++
            break
          }
          case 'plans': {
            const name = rec.name?.toString().trim()
            const price_cents = parseInt(rec.price_cents || rec.priceCents, 10)
            const billing_interval = rec.billing_interval?.toString().trim() || rec.billingInterval?.toString().trim() || 'monthly'

            if (!name) throw new Error('Missing required field: name')
            if (isNaN(price_cents)) throw new Error('price_cents must be a number')

            await pool.query(
              `INSERT INTO plans (name, price_cents, billing_interval) VALUES ($1, $2, $3)`,
              [name, price_cents, billing_interval]
            )
            results.successful++
            break
          }
          case 'credits': {
            const email = rec.user_email?.toString().trim() || rec.email?.toString().trim()
            const sessions = parseInt(rec.sessions_remaining || rec.sessionsRemaining, 10)
            const expires = rec.expires_at || rec.expiresAt || null

            if (!email) throw new Error('Missing required field: user_email')
            if (isNaN(sessions) || sessions < 0) throw new Error('sessions_remaining must be a non-negative number')

            // Find user ID
            const uRes = await pool.query(`SELECT id FROM users WHERE email = $1`, [email])
            if (uRes.rowCount === 0) throw new Error(`User not found with email: ${email}`)
            const userId = uRes.rows[0].id

            await pool.query(
              `INSERT INTO credits (user_id, sessions_remaining, expires_at) VALUES ($1, $2, $3)`,
              [userId, sessions, expires ? new Date(expires) : null]
            )
            results.successful++
            break
          }
          case 'bookings': {
            const classId = rec.class_id?.toString().trim() || rec.classId?.toString().trim()
            const email = rec.user_email?.toString().trim() || rec.email?.toString().trim()
            const guestEmail = rec.guest_email?.toString().trim() || rec.guestEmail?.toString().trim()
            
            if (!classId) throw new Error('Missing required field: class_id')
            if (!email && !guestEmail) throw new Error('Either user_email or guest_email must be provided')

            let userId = null
            if (email) {
              const uRes = await pool.query(`SELECT id FROM users WHERE email = $1`, [email])
              if (uRes.rowCount === 0) throw new Error(`User not found with email: ${email}`)
              userId = uRes.rows[0].id
            }

            const source = userId ? 'membership' : 'drop_in'

            await pool.query(
              `INSERT INTO bookings (user_id, class_id, booking_source, guest_email) 
               VALUES ($1, $2, $3, $4)
               ON CONFLICT DO NOTHING`,
              [userId, classId, source, userId ? null : guestEmail]
            )
            results.successful++
            break
          }
          default:
            throw new Error(`Invalid resource: ${resource}`)
        }
      } catch (err) {
        results.failed++
        results.errors.push(`Row ${i + 1}: ${err.message}`)
      }
    }

    res.json({ results })
  } catch (err) {
    next(err)
  }
}

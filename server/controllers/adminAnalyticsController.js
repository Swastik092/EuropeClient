import { pool } from '../config/database.js'
import { assertAdminConfigSecret } from '../utils/adminConfigAuth.js'

export async function getAnalytics(req, res, next) {
  try {
    assertAdminConfigSecret(req)

    const membersRes = await pool.query(`SELECT COUNT(*) as count FROM user_plans WHERE status = 'active'`)
    const activeMembers = parseInt(membersRes.rows[0].count, 10)

    const bookingsRes = await pool.query(`
      SELECT DATE(created_at) as date, COUNT(*) as count 
      FROM bookings 
      GROUP BY DATE(created_at) 
      ORDER BY DATE(created_at) DESC 
      LIMIT 14
    `)
    const bookingsPerDay = bookingsRes.rows.reverse().map(r => ({
      date: typeof r.date === 'string' ? r.date.split('T')[0] : new Date(r.date).toISOString().split('T')[0],
      count: parseInt(r.count, 10)
    }))

    const occupancyRes = await pool.query(`
      SELECT 
        EXTRACT(HOUR FROM starts_at) as hour,
        AVG(
          (SELECT COUNT(*) FROM bookings b WHERE b.class_id = c.id AND b.status IN ('confirmed', 'attended'))::float / NULLIF(c.capacity, 0)
        ) as avg_occupancy
      FROM classes c
      GROUP BY EXTRACT(HOUR FROM starts_at)
      ORDER BY EXTRACT(HOUR FROM starts_at) ASC
    `)
    const occupancyByHour = occupancyRes.rows.map(r => ({
      hour: `${r.hour.toString().padStart(2, '0')}:00`,
      occupancy: parseFloat((parseFloat(r.avg_occupancy || 0) * 100).toFixed(1))
    }))

    const overallOccupancyRes = await pool.query(`
      SELECT AVG(
        (SELECT COUNT(*) FROM bookings b WHERE b.class_id = c.id AND b.status IN ('confirmed', 'attended'))::float / NULLIF(c.capacity, 0)
      ) as avg_occupancy
      FROM classes c
    `)
    const averageOccupancy = (parseFloat(overallOccupancyRes.rows[0].avg_occupancy || 0) * 100).toFixed(1)

    const cancellationsRes = await pool.query(`SELECT COUNT(*) as count FROM bookings WHERE status = 'cancelled'`)
    const cancellations = parseInt(cancellationsRes.rows[0].count, 10)

    const noShowsRes = await pool.query(`SELECT COUNT(*) as count FROM attendance_logs WHERE verdict = 'no_show'`)
    const noShows = parseInt(noShowsRes.rows[0].count, 10)

    const packagesRes = await pool.query(`SELECT COUNT(*) as count FROM credits WHERE package_id IS NOT NULL`)
    const extraPackagesSold = parseInt(packagesRes.rows[0].count, 10)

    const dropInsRes = await pool.query(`SELECT COUNT(*) as count FROM bookings WHERE booking_source = 'drop_in'`)
    const dropInsSold = parseInt(dropInsRes.rows[0].count, 10)

    const failedPaymentsRes = await pool.query(`SELECT COUNT(*) as count FROM payments WHERE status = 'failed'`)
    const failedPayments = parseInt(failedPaymentsRes.rows[0].count, 10)

    res.json({
      metrics: {
        activeMembers,
        averageOccupancy: `${averageOccupancy}%`,
        cancellations,
        noShows,
        extraPackagesSold,
        dropInsSold,
        failedPayments
      },
      charts: {
        bookingsPerDay,
        occupancyByHour
      }
    })
  } catch (err) {
    next(err)
  }
}

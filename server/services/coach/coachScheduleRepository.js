import { BOOKING_NON_OCCUPYING_SPOT_STATUSES } from '../bookings/bookingWriteRepository.js'

/**
 * All classes scheduled on `localDate` in `calendarTimezone`.
 * Includes `spotsTaken` vs capacity (excluding non-seat-holding statuses).
 */
export async function selectClassesWithOccupancyForLocalDate(pool, input) {
  const { calendarTimezone, localIsoDate } = input
  const statusParams = BOOKING_NON_OCCUPYING_SPOT_STATUSES
  const inList = statusParams.map((_, i) => `$${i + 3}`).join(', ')
  const query = `
    SELECT c.id,
           c.title,
           c.coach_name,
           c.starts_at,
           c.ends_at,
           c.capacity,
           c.cancelled_at,
           (
             SELECT COUNT(*)::int
               FROM bookings b
              WHERE b.class_id = c.id
                AND b.status NOT IN (${inList})
           ) AS spots_taken
      FROM classes c
     WHERE (c.starts_at AT TIME ZONE $1)::date = $2::date
     ORDER BY c.starts_at ASC
  `
  const params = [calendarTimezone, localIsoDate, ...statusParams]
  const result = await pool.query(query, params)
  return result.rows
}

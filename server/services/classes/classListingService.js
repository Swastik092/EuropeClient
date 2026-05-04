import { pool } from '../../config/database.js'

import { selectUpcomingClassesWithAvailability } from './classListingRepository.js'

export async function listUpcomingClassesForMember() {
  const rows = await selectUpcomingClassesWithAvailability(pool)
  return rows.map((r) => {
    const capacity = Number(r.capacity)
    const booked = Number(r.booked_count)
    const holds = Number(r.hold_count)
    const spotsAvailable = Math.max(0, capacity - booked - holds)
    return {
      id: r.id,
      title: r.title,
      coachName: r.coach_name,
      startsAt: r.starts_at,
      endsAt: r.ends_at,
      capacity,
      bookedCount: booked,
      holdCount: holds,
      spotsAvailable,
      isFull: spotsAvailable <= 0,
    }
  })
}

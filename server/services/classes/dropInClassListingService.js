import { pool } from '../../config/database.js'
import { selectUpcomingClassesForDropIn } from './dropInClassRepository.js'
import { countActiveDropInBookingsForClass } from '../bookings/bookingWriteRepository.js'

/**
 * Public list for guest drop-in picker (no auth).
 */
export async function listPublicDropInClasses() {
  const rows = await selectUpcomingClassesForDropIn(pool)
  const out = []
  for (const r of rows) {
    const capacity = Number(r.capacity)
    const booked = Number(r.booked_count)
    const holds = Number(r.hold_count)
    const totalSeatsLeft = Math.max(0, capacity - booked - holds)
    const dropCap = Number(r.drop_in_capacity)
    const dropTaken = await countActiveDropInBookingsForClass(pool, r.id)
    const dropSlotsLeft = Math.max(0, dropCap - dropTaken)
    const spotsAvailableForDropIn = Math.min(totalSeatsLeft, dropSlotsLeft)
    out.push({
      id: r.id,
      title: r.title,
      coachName: r.coach_name,
      startsAt: r.starts_at,
      endsAt: r.ends_at,
      capacity,
      dropInCapacity: dropCap,
      dropInPriceCents: Number(r.drop_in_price_cents),
      spotsAvailableForDropIn,
      isDropInFull: spotsAvailableForDropIn <= 0,
    })
  }
  return out
}

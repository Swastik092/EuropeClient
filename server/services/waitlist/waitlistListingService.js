import { pool } from '../../config/database.js'
import { assertUuid } from '../../validators/requestValidators.js'

import { selectWaitlistEntriesForUser } from './waitlistRepository.js'

/** @param {{ userId: string }} input */
export async function listWaitlistEntriesForMember(input) {
  const { userId } = input
  assertUuid(userId, 'userId')

  const rows = await selectWaitlistEntriesForUser(pool, userId)
  return rows.map((r) => ({
    id: r.id,
    classId: r.class_id,
    status: r.status,
    joinedAt: r.joined_at,
    offeredAt: r.offered_at,
    confirmationDeadline: r.confirmation_deadline,
    acceptedAt: r.accepted_at,
    bookingId: r.booking_id,
    classTitle: r.class_title,
    classStartsAt: r.class_starts_at,
    fifoQueuePosition: r.fifo_queue_position != null ? Number(r.fifo_queue_position) : null,
    awaitingConfirmation: Boolean(
      r.status === 'pending' && r.confirmation_deadline != null,
    ),
  }))
}

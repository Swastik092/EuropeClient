import { pool } from '../../config/database.js'
import { withTransaction } from '../../db/transaction.js'
import {
  lockClassRowForUpdate,
  countAvailableBookingSlots,
} from '../bookings/bookingWriteRepository.js'
import { assertBaseEligibility } from '../bookings/bookingValidation.js'
import { assertUuid } from '../../validators/requestValidators.js'
import { WaitlistError } from './errors.js'
import { insertWaitlistJoin } from './waitlistRepository.js'
import { sweepWaitlistForClass } from './waitlistAdvance.js'

/** @param {{ userId: string; classId: string }} input */
export async function joinWaitlistForClass(input) {
  const { userId, classId } = input
  assertUuid(userId, 'userId')
  assertUuid(classId, 'classId')

  return withTransaction(pool, async (client) => {
    await sweepWaitlistForClass(client, classId)

    const classRow = await lockClassRowForUpdate(client, classId)
    if (!classRow) {
      throw new WaitlistError('CLASS_NOT_FOUND', 'Class not found.', 404)
    }

    try {
      await assertBaseEligibility(client, userId)
    } catch (err) {
      // Map booking validation errors to waitlist errors so the UI displays them properly
      throw new WaitlistError(err.code || 'ELIGIBILITY_FAILED', err.message || 'You are not eligible to join the waitlist.', err.statusCode || 400)
    }

    const available = await countAvailableBookingSlots(client, classId, classRow.capacity)
    if (available > 0) {
      throw new WaitlistError(
        'WAITLIST_ONLY_WHEN_FULL',
        'This class still has capacity. Book a seat directly instead of joining the waiting list.',
        409,
      )
    }

    try {
      const entry = await insertWaitlistJoin(client, { userId, classId })
      return entry
    } catch (err) {
      if (/** @type {any} */ (err).code === '23505') {
        throw new WaitlistError(
          'WAITLIST_DUPLICATE',
          'You are already on the waiting list for this class.',
          409,
        )
      }
      throw err
    }
  })
}

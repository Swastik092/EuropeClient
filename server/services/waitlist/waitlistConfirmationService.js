import { pool } from '../../config/database.js'
import { withTransaction } from '../../db/transaction.js'
import { BookingValidationError } from '../bookings/errors.js'
import { createConfirmedBookingAtomic } from '../bookings/bookingFulfillment.js'
import { CreditDomainError } from '../credits/errors.js'
import { assertUuid } from '../../validators/requestValidators.js'
import { WAITLIST_STATUS } from './constants.js'
import { WaitlistError } from './errors.js'
import {
  acceptWaitlistEntry,
  expireWaitlistEntry,
  lockWaitlistEntryById,
} from './waitlistRepository.js'
import { sweepWaitlistForClass } from './waitlistAdvance.js'

/** @param {{ userId: string; entryId: string }} input */
export async function confirmWaitlistEntryAsUser(input) {
  const { userId, entryId } = input
  assertUuid(userId, 'userId')
  assertUuid(entryId, 'entryId')

  return withTransaction(pool, async (client) => {
    const entry = await lockWaitlistEntryById(client, entryId)
    if (!entry || entry.status !== WAITLIST_STATUS.PENDING) {
      throw new WaitlistError('WAITLIST_ENTRY_NOT_PENDING', 'This waitlist entry is not pending.', 400)
    }

    if (entry.user_id !== userId) {
      throw new WaitlistError('WAITLIST_FORBIDDEN', 'You cannot modify this entry.', 403)
    }

    if (!entry.confirmation_deadline) {
      throw new WaitlistError(
        'WAITLIST_NOT_OFFERED',
        'There is nothing to confirm yet. Wait until you receive a spot offer.',
        409,
      )
    }

    await sweepWaitlistForClass(client, entry.class_id)

    const entryAfter = await lockWaitlistEntryById(client, entryId)
    if (!entryAfter || entryAfter.status !== WAITLIST_STATUS.PENDING) {
      throw new WaitlistError('WAITLIST_ENTRY_GONE', 'This waitlist entry is no longer available.', 400)
    }

    if (entryAfter.confirmation_deadline <= new Date()) {
      await expireWaitlistEntry(client, entryId)
      await sweepWaitlistForClass(client, entryAfter.class_id)
      throw new WaitlistError(
        'WAITLIST_CONFIRMATION_EXPIRED',
        'The confirmation deadline has passed. You have been skipped in the queue.',
        410,
      )
    }

    let booking
    try {
      booking = await createConfirmedBookingAtomic(client, {
        userId,
        classId: entryAfter.class_id,
      })
    } catch (err) {
      if (err instanceof BookingValidationError || err instanceof CreditDomainError) {
        await expireWaitlistEntry(client, entryId)
        await sweepWaitlistForClass(client, entryAfter.class_id)

        // Surface CLASS_CANCELLED with a clear message rather than a generic error
        if (err instanceof BookingValidationError && err.code === 'CLASS_CANCELLED') {
          throw new WaitlistError(
            'WAITLIST_CLASS_CANCELLED',
            'The session was cancelled by the gym after you joined the waiting list. Your spot offer has been removed.',
            409,
          )
        }

        // Surface NO_CREDITS specifically
        if (err instanceof BookingValidationError && err.code === 'NO_CREDITS') {
          throw new WaitlistError(
            'NO_CREDITS',
            'You have no session credits. Top up your account and then re-join the waiting list.',
            402,
          )
        }
      }
      throw err
    }

    await acceptWaitlistEntry(client, { entryId, bookingId: booking.id })

    await sweepWaitlistForClass(client, entryAfter.class_id)

    return { booking, waitlistEntryId: entryId }
  })
}

/** @param {{ userId: string; entryId: string }} input */
export async function declineWaitlistOffer(input) {
  const { userId, entryId } = input
  assertUuid(userId, 'userId')
  assertUuid(entryId, 'entryId')

  return withTransaction(pool, async (client) => {
    const entry = await lockWaitlistEntryById(client, entryId)
    if (!entry) {
      throw new WaitlistError('WAITLIST_NOT_FOUND', 'Waitlist entry not found.', 404)
    }

    if (entry.user_id !== userId) {
      throw new WaitlistError('WAITLIST_FORBIDDEN', 'You cannot modify this entry.', 403)
    }

    if (entry.status !== WAITLIST_STATUS.PENDING) {
      throw new WaitlistError('WAITLIST_ENTRY_NOT_PENDING', 'This waitlist entry is not pending.', 400)
    }

    await expireWaitlistEntry(client, entryId)
    await sweepWaitlistForClass(client, entry.class_id)
    return { expired: true }
  })
}

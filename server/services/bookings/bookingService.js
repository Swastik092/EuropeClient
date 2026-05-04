import { pool } from '../../config/database.js'
import { withTransaction } from '../../db/transaction.js'
import { BOOKING_STATUS } from '../credits/constants.js'
import {
  logLateCancellationForfeitInTransaction,
  returnCreditInTransaction,
} from '../credits/creditService.js'
import { lockBookingById } from '../credits/bookingRepository.js'
import { lockBookingPolicyForUpdate } from './bookingPolicyRepository.js'
import { sweepWaitlistForClass } from '../waitlist/waitlistAdvance.js'
import { BookingValidationError } from './errors.js'
import { countSpendableSessionCredits } from './bookingValidation.js'
import { grantExtraPackageCreditsInTransaction } from '../packages/packagePurchaseService.js'
import { createConfirmedBookingAtomic } from './bookingFulfillment.js'
import { BOOKING_OUTCOME_TYPE } from './outcomeConstants.js'
import { lockClassRowForUpdate, updateBookingWithOutcome } from './bookingWriteRepository.js'
import { logAudit } from '../audit/auditService.js'

/**
 * Creates a booking and consumes one session credit in a single transaction.
 * When `purchasePackageId` is set, grants that catalog pack first only if the member has zero spendable credits (buy-and-book in one step).
 *
 * @param {{ userId: string; classId: string; purchasePackageId?: string | null }} input
 */
export async function createBooking(input) {
  const { userId, classId, purchasePackageId = null } = input

  return withTransaction(pool, async (client) => {
    if (purchasePackageId) {
      const before = await countSpendableSessionCredits(client, userId)
      if (before >= 1) {
        throw new BookingValidationError(
          'PACKAGE_PURCHASE_REDUNDANT',
          'You already have session credits. Book without purchasePackageId, or use your existing balance.',
          409,
        )
      }
      await grantExtraPackageCreditsInTransaction(client, { userId, packageId: purchasePackageId })
    }

    await sweepWaitlistForClass(client, classId)

    const booking = await createConfirmedBookingAtomic(client, {
      userId,
      classId,
    })

    return booking
  })
}

/**
 * Cancels an active booking (valid policy), refunds credit if applicable, advances waitlists.
 *
 * @param {{ userId: string; bookingId: string }} input
 */
export async function cancelBookingForMember(input) {
  const { userId, bookingId } = input

  return withTransaction(pool, async (client) => {
    const booking = await lockBookingById(client, bookingId)
    if (!booking) {
      throw new BookingValidationError('BOOKING_NOT_FOUND', 'Booking not found.')
    }

    if (booking.user_id !== userId) {
      throw new BookingValidationError('BOOKING_FORBIDDEN', 'You cannot cancel this booking.', 403)
    }

    if (booking.status === BOOKING_STATUS.CANCELLED_VALID) {
      throw new BookingValidationError('BOOKING_ALREADY_CANCELLED', 'This booking is already cancelled.')
    }

    if (booking.status !== BOOKING_STATUS.CONFIRMED) {
      throw new BookingValidationError(
        'BOOKING_NOT_CANCELLABLE',
        'Only confirmed bookings can be cancelled via this endpoint.',
      )
    }

    const policy = await lockBookingPolicyForUpdate(client)

    const classRow = await lockClassRowForUpdate(client, booking.class_id)
    if (!classRow) {
      throw new BookingValidationError('CLASS_NOT_FOUND', 'Class not found.')
    }

    const cutoffState = await client.query(
      `SELECT ($1::timestamptz <= now()) AS already_started,
              ($1::timestamptz >= now() + make_interval(hours => $2::int))
                AS qualifies_for_credit_return`,
      [classRow.starts_at, policy.cancellation_cutoff_hours],
    )

    const st = cutoffState.rows[0]
    if (!st) {
      throw new BookingValidationError('CLASS_NOT_FOUND', 'Class not found.')
    }
    if (st.already_started) {
      throw new BookingValidationError(
        'BOOKING_CLASS_STARTED',
        'You cannot cancel a booking once the session has begun.',
      )
    }

    const nextStatus = st.qualifies_for_credit_return
      ? BOOKING_STATUS.CANCELLED_VALID
      : BOOKING_STATUS.CANCELLED_LATE

    const outcomeType = st.qualifies_for_credit_return
      ? BOOKING_OUTCOME_TYPE.CANCEL_WITHIN_WINDOW
      : BOOKING_OUTCOME_TYPE.CANCEL_AFTER_WINDOW

    const updated = await updateBookingWithOutcome(client, {
      bookingId,
      userId,
      status: nextStatus,
      outcomeType,
      outcomeAffectedCreditId: booking.charged_credit_id,
    })

    if (!updated) {
      throw new BookingValidationError('BOOKING_FORBIDDEN', 'You cannot cancel this booking.', 403)
    }

    const classIdAfterCancel = booking.class_id

    if (nextStatus === BOOKING_STATUS.CANCELLED_VALID) {
      if (booking.charged_credit_id) {
        await returnCreditInTransaction(client, { bookingId })
      }
    } else if (booking.charged_credit_id) {
      await logLateCancellationForfeitInTransaction(client, { bookingId })
    }

    await sweepWaitlistForClass(client, classIdAfterCancel)

    await logAudit(client, { userId, actionType: 'BOOKING_CANCELLED', metadata: { bookingId, classId: classIdAfterCancel, nextStatus, outcomeType } })

    return updated
  })
}

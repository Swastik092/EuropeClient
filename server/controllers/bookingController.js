import { pool } from '../config/database.js'
import { selectBookingsWithClassesForUser } from '../services/bookings/bookingReadRepository.js'
import { cancelBookingForMember, createBooking } from '../services/bookings/bookingService.js'
import { assertUuid } from '../validators/requestValidators.js'

export async function getMyBookings(req, res, next) {
  try {
    const userId = req.user?.userId
    if (!userId) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required.' } })
    }
    assertUuid(userId, 'userId')

    const rows = await selectBookingsWithClassesForUser(pool, userId)
    const bookings = rows.map((r) => ({
      id: r.id,
      status: r.status,
      classId: r.class_id,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      outcomeType: r.outcome_type,
      outcomeRecordedAt: r.outcome_recorded_at,
      outcomeAffectedCreditId: r.outcome_affected_credit_id,
      classTitle: r.class_title,
      classCoachName: r.class_coach_name,
      classStartsAt: r.class_starts_at,
      classEndsAt: r.class_ends_at,
    }))
    return res.status(200).json({ bookings })
  } catch (err) {
    return next(err)
  }
}

export async function postCreateBooking(req, res, next) {
  try {
    // Scheduling rules (`booking_policies`): advance window, per-day/week caps,
    // no overlapping sessions — enforced atomically inside `createBooking` / validation.
    const classId = req.body?.classId ?? req.body?.class_id
    if (!classId || typeof classId !== 'string') {
      return res.status(400).json({
        error: { code: 'MISSING_FIELDS', message: 'classId is required in the request body.' },
      })
    }
    assertUuid(classId, 'classId')

    const userId = req.user?.userId
    if (!userId) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required.' } })
    }

    const rawPurchase = req.body?.purchasePackageId ?? req.body?.purchase_package_id
    let purchasePackageId = null
    if (rawPurchase != null && rawPurchase !== '') {
      if (typeof rawPurchase !== 'string') {
        return res.status(400).json({
          error: { code: 'INVALID_FIELDS', message: 'purchasePackageId must be a string UUID when provided.' },
        })
      }
      assertUuid(rawPurchase, 'purchasePackageId')
      purchasePackageId = rawPurchase
    }

    const booking = await createBooking({ userId, classId, purchasePackageId })
    return res.status(201).json({ booking })
  } catch (err) {
    return next(err)
  }
}

export async function postCancelBooking(req, res, next) {
  try {
    // Cancellation cutoff (`booking_policies`) — valid refund vs late forfeit enforced in bookingService.
    const { bookingId } = req.params
    assertUuid(bookingId, 'bookingId')

    const userId = req.user?.userId
    if (!userId) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required.' } })
    }

    const booking = await cancelBookingForMember({ userId, bookingId })
    return res.status(200).json({ booking })
  } catch (err) {
    return next(err)
  }
}

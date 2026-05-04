import { PAYMENT_STATUS, USER_PLAN_STATUS } from './constants.js'
import { BookingValidationError } from './errors.js'
import { enforceBookingPoliciesForCreate } from './bookingPolicyRules.js'
import { lockBookingPolicyForUpdate } from './bookingPolicyRepository.js'
import {
  countActiveBookingsForClass,
  countConfirmationHoldsForClass,
  lockClassRowForUpdate,
  userExists,
} from './bookingWriteRepository.js'
import { selectActiveCreditPackages } from '../packages/creditPackageRepository.js'

function mapCatalogPackage(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    sessionsIncluded: row.sessions_included,
    validityDays: row.validity_days,
    priceCents: row.price_cents,
    sortOrder: row.sort_order,
  }
}

/**
 * @param {import('pg').PoolClient} client
 * @param {string} userId
 */
export async function assertUserExists(client, userId) {
  const ok = await userExists(client, userId)
  if (!ok) {
    throw new BookingValidationError('USER_NOT_FOUND', 'User not found.')
  }
}

/**
 * Set when payment webhooks record a failure; cleared on successful payment webhook.
 *
 * @param {import('pg').PoolClient} client
 * @param {string} userId
 */
export async function assertBookingNotBlockedByBilling(client, userId) {
  const result = await client.query(
    `SELECT booking_blocked FROM users WHERE id = $1`,
    [userId],
  )
  const blocked = result.rows[0]?.booking_blocked ?? false

  if (blocked) {
    throw new BookingValidationError(
      'PAYMENT_FAILED_BLOCK',
      'Your billing needs attention due to a failed payment. Resolve payment before booking.',
    )
  }
}

/**
 * @param {import('pg').PoolClient} client
 * @param {string} userId
 */
export async function assertActivePlan(client, userId) {
  const result = await client.query(
    `SELECT 1
     FROM user_plans up
     WHERE up.user_id = $1
       AND up.status = $2
       AND up.current_period_start <= now()
       AND (up.current_period_end IS NULL OR up.current_period_end > now())
     LIMIT 1`,
    [userId, USER_PLAN_STATUS.ACTIVE],
  )

  if (result.rowCount === 0) {
    throw new BookingValidationError(
      'NO_ACTIVE_PLAN',
      'You need an active membership plan before booking a class.',
    )
  }
}

/**
 * @param {import('pg').PoolClient} client
 * @param {string} userId
 */
export async function countSpendableSessionCredits(client, userId) {
  const result = await client.query(
    `SELECT COALESCE(SUM(c.sessions_remaining), 0)::int AS total
     FROM credits c
     WHERE c.user_id = $1
       AND c.sessions_remaining > 0
       AND (c.expires_at IS NULL OR c.expires_at > now())`,
    [userId],
  )
  return result.rows[0]?.total ?? 0
}

/**
 * @param {import('pg').PoolClient} client
 * @param {string} userId
 */
export async function assertHasSpendableCredits(client, userId) {
  const total = await countSpendableSessionCredits(client, userId)
  if (total < 1) {
    const catalog = await selectActiveCreditPackages(client)
    throw new BookingValidationError(
      'NO_CREDITS',
      'You have no available session credits. Purchase a session pack or renew membership credits to book.',
      400,
      { packages: catalog.map(mapCatalogPackage) },
    )
  }
}

/**
 * @param {import('pg').PoolClient} client
 * @param {string} userId
 */
export async function assertNoPendingPayment(client, userId) {
  const result = await client.query(
    `SELECT status
     FROM payments p
     WHERE p.user_id = $1
       AND p.status IN ($2, $3)
     LIMIT 1`,
    [userId, PAYMENT_STATUS.PENDING, PAYMENT_STATUS.FAILED],
  )

  if (result.rowCount > 0) {
    // Distinguish failed vs pending for clearer UX
    const row = result.rows[0]
    if (row?.status === PAYMENT_STATUS.FAILED) {
      throw new BookingValidationError(
        'PAYMENT_FAILED_BLOCK',
        'Your last payment failed. Please update your payment method before booking a class.',
      )
    }
    throw new BookingValidationError(
      'PENDING_PAYMENT',
      'You have a payment currently being processed. Please wait for it to complete before making a new booking.',
    )
  }
}

/**
 * Booked seats plus active manual waitlist confirmation holds must be below capacity.
 * @param {import('pg').PoolClient} client
 * @param {string} classId
 * @param {number} capacity
 */
/**
 * @param {import('pg').PoolClient} client
 * @param {{ cancelled_at?: Date | null }} classRow
 */
export async function assertClassSessionNotCancelled(classRow) {
  if (classRow.cancelled_at != null) {
    throw new BookingValidationError(
      'CLASS_CANCELLED',
      'This session was cancelled and is no longer bookable.',
      409,
    )
  }
}

export async function assertClassHasAvailableBookingSlot(client, classId, capacity) {
  const booked = await countActiveBookingsForClass(client, classId)
  const holds = await countConfirmationHoldsForClass(client, classId)
  if (booked + holds >= capacity) {
    throw new BookingValidationError(
      'CLASS_FULL',
      'This class is full. There are no available spots left.',
    )
  }
}

export async function assertBaseEligibility(client, userId) {
  await assertUserExists(client, userId)
  await assertBookingNotBlockedByBilling(client, userId)
  await assertActivePlan(client, userId)
  await assertHasSpendableCredits(client, userId)
  await assertNoPendingPayment(client, userId)
}

/**
 * Runs all booking eligibility checks (call after locking the class row for capacity safety).
 *
 * @param {import('pg').PoolClient} client
 * @param {{ userId: string; classId: string; capacity: number }} input
 */
export async function assertBookingEligibility(client, input) {
  const { userId, classId, capacity } = input

  await assertBaseEligibility(client, userId)
  await assertClassHasAvailableBookingSlot(client, classId, capacity)
}

/**
 * Locks the class row then validates everything including capacity.
 *
 * @param {import('pg').PoolClient} client
 * @param {{ userId: string; classId: string }} input
 * @returns {Promise<object>} class row
 */
export async function validateAndLockClassForBooking(client, input) {
  const { userId, classId } = input

  const policy = await lockBookingPolicyForUpdate(client)

  const classRow = await lockClassRowForUpdate(client, classId)
  if (!classRow) {
    throw new BookingValidationError('CLASS_NOT_FOUND', 'Class not found.')
  }

  await assertClassSessionNotCancelled(classRow)

  await assertBookingEligibility(client, {
    userId,
    classId,
    capacity: classRow.capacity,
  })

  await enforceBookingPoliciesForCreate(client, { userId, classRow, policy })

  return classRow
}

import { pool } from '../../config/database.js'
import { withTransaction } from '../../db/transaction.js'
import { lockBookingById, setBookingChargedCredit, setBookingCreditReturnedAt } from './bookingRepository.js'
import { BOOKING_STATUS, LEDGER_ENTRY_TYPE } from './constants.js'
import { CreditDomainError } from './errors.js'
import { insertLedgerEntry } from './ledgerRepository.js'
import {
  applyCreditDelta,
  insertEmptyCreditWallet,
  lockCreditWalletForUser,
  lockCreditWalletForUserAndPlan,
  lockSpendableWalletForUser,
} from './walletRepository.js'
import { logAudit } from '../audit/auditService.js'
import { sendLowCreditsWarningEmail } from '../notifications/emailService.js'

/**
 * Add session credits to a wallet (grant).
 * Provide either `creditId` (must belong to `userId`) or `planId` (bucket per user+plan, created if missing).
 *
 * @param {object} input
 * @param {string} input.userId
 * @param {number} input.amount positive integer
 * @param {string | null} [input.planId]
 * @param {string | null} [input.creditId]
 * @param {string | null} [input.bookingId] optional link for audit
 * @param {string | null} [input.note]
 */
export async function addCredits(input) {
  const { userId, amount, planId = null, creditId = null, bookingId = null, note = null } = input

  if (!Number.isInteger(amount) || amount <= 0) {
    throw new CreditDomainError('INVALID_AMOUNT', 'amount must be a positive integer')
  }

  return withTransaction(pool, async (client) => {
    let wallet

    if (creditId) {
      wallet = await lockCreditWalletForUser(client, creditId, userId)
      if (!wallet) {
        throw new CreditDomainError('CREDIT_NOT_FOUND', 'Credit wallet not found for this user')
      }
    } else {
      wallet = await lockCreditWalletForUserAndPlan(client, userId, planId)
      if (!wallet) {
        wallet = await insertEmptyCreditWallet(client, userId, planId)
      }
    }

    const updated = await applyCreditDelta(client, wallet.id, amount)
    if (!updated) {
      throw new CreditDomainError('BALANCE_UPDATE_FAILED', 'Could not apply credit grant')
    }

    await insertLedgerEntry(client, {
      userId,
      creditId: wallet.id,
      bookingId,
      entryType: LEDGER_ENTRY_TYPE.GRANT,
      delta: amount,
      note,
    })

    await logAudit(client, { userId, actionType: 'CREDIT_ADDED', metadata: { creditId: wallet.id, amount, note } })

    return { creditId: wallet.id, sessionsRemaining: updated.sessions_remaining }
  })
}

/**
 * Consume exactly one credit for an existing booking row (caller must manage transaction boundaries).
 *
 * @param {import('pg').PoolClient} client
 * @param {object} input
 * @param {string} input.bookingId
 */
export async function consumeCreditInTransaction(client, input) {
  const { bookingId } = input

  const booking = await lockBookingById(client, bookingId)
  if (!booking) {
    throw new CreditDomainError('BOOKING_NOT_FOUND', 'Booking not found')
  }

  if (booking.charged_credit_id) {
    throw new CreditDomainError('CREDIT_ALREADY_CONSUMED', 'This booking already consumed a credit')
  }

  const wallet = await lockSpendableWalletForUser(client, booking.user_id)
  if (!wallet) {
    throw new CreditDomainError('INSUFFICIENT_CREDITS', 'No spendable credits available')
  }

  const updated = await applyCreditDelta(client, wallet.id, -1)
  if (!updated) {
    throw new CreditDomainError('INSUFFICIENT_CREDITS', 'Not enough credits on the selected wallet')
  }

  await setBookingChargedCredit(client, bookingId, wallet.id)

  await insertLedgerEntry(client, {
    userId: booking.user_id,
    creditId: wallet.id,
    bookingId,
    entryType: LEDGER_ENTRY_TYPE.CONSUME,
    delta: -1,
    note: null,
  })

  await logAudit(client, { userId: booking.user_id, actionType: 'CREDIT_CONSUMED', metadata: { creditId: wallet.id, bookingId } })

  if (updated.sessions_remaining <= 2) {
    const res = await client.query('SELECT email, full_name FROM users WHERE id = $1', [booking.user_id])
    const u = res.rows[0]
    if (u) {
      void sendLowCreditsWarningEmail({
        to: u.email,
        memberName: u.full_name || 'Member',
        sessionsRemaining: updated.sessions_remaining
      }).catch(err => console.warn('low credit email skipped:', err))
    }
  }

  return { creditId: wallet.id, sessionsRemaining: updated.sessions_remaining }
}

/**
 * Consume exactly one credit for a booking (call when a booking is confirmed / should charge a session).
 *
 * @param {object} input
 * @param {string} input.bookingId
 */
export async function consumeCredit(input) {
  return withTransaction(pool, async (client) => consumeCreditInTransaction(client, input))
}

/**
 * Requires booking row locked with `FOR UPDATE`.
 *
 * @param {import('pg').PoolClient} client
 * @param {{ bookingId: string }} input
 */
export async function returnCreditInTransaction(client, input) {
  const { bookingId } = input

  const booking = await lockBookingById(client, bookingId)
  if (!booking) {
    throw new CreditDomainError('BOOKING_NOT_FOUND', 'Booking not found')
  }

  if (booking.status !== BOOKING_STATUS.CANCELLED_VALID) {
    throw new CreditDomainError(
      'RETURN_NOT_ALLOWED',
      'Credits can only be returned for bookings cancelled under the valid policy',
    )
  }

  if (!booking.charged_credit_id) {
    throw new CreditDomainError('NOTHING_TO_RETURN', 'No consumed credit is associated with this booking')
  }

  if (booking.credit_returned_at) {
    throw new CreditDomainError('CREDIT_ALREADY_RETURNED', 'Credit was already returned for this booking')
  }

  const wallet = await lockCreditWalletForUser(client, booking.charged_credit_id, booking.user_id)
  if (!wallet) {
    throw new CreditDomainError('CREDIT_NOT_FOUND', 'Charged credit wallet not found')
  }

  const updated = await applyCreditDelta(client, wallet.id, 1)
  if (!updated) {
    throw new CreditDomainError('BALANCE_UPDATE_FAILED', 'Could not return credit to wallet')
  }

  await setBookingCreditReturnedAt(client, bookingId)

  await insertLedgerEntry(client, {
    userId: booking.user_id,
    creditId: wallet.id,
    bookingId,
    entryType: LEDGER_ENTRY_TYPE.RETURN,
    delta: 1,
    note: null,
  })

  await logAudit(client, { userId: booking.user_id, actionType: 'CREDIT_RETURNED', metadata: { creditId: wallet.id, bookingId } })

  return { creditId: wallet.id, sessionsRemaining: updated.sessions_remaining }
}

/**
 * Return one credit after a **valid** cancellation (policy enforced by booking status).
 *
 * @param {object} input
 * @param {string} input.bookingId
 */
export async function returnCredit(input) {
  const { bookingId } = input
  return withTransaction(pool, async (client) => returnCreditInTransaction(client, { bookingId }))
}

export async function adminReturnCreditInTransaction(client, input) {
  const { bookingId } = input

  const booking = await lockBookingById(client, bookingId)
  if (!booking) {
    throw new CreditDomainError('BOOKING_NOT_FOUND', 'Booking not found')
  }

  if (!booking.charged_credit_id) {
    throw new CreditDomainError('NOTHING_TO_RETURN', 'No consumed credit is associated with this booking')
  }

  if (booking.credit_returned_at) {
    throw new CreditDomainError('CREDIT_ALREADY_RETURNED', 'Credit was already returned for this booking')
  }

  const wallet = await lockCreditWalletForUser(client, booking.charged_credit_id, booking.user_id)
  if (!wallet) {
    throw new CreditDomainError('CREDIT_NOT_FOUND', 'Charged credit wallet not found')
  }

  const updated = await applyCreditDelta(client, wallet.id, 1)
  if (!updated) {
    throw new CreditDomainError('BALANCE_UPDATE_FAILED', 'Could not return credit to wallet')
  }

  await setBookingCreditReturnedAt(client, bookingId)

  await insertLedgerEntry(client, {
    userId: booking.user_id,
    creditId: wallet.id,
    bookingId,
    entryType: LEDGER_ENTRY_TYPE.RETURN,
    delta: 1,
    note: 'Admin manual override return',
  })

  await logAudit(client, { userId: null, actionType: 'ADMIN_CREDIT_RETURNED', metadata: { creditId: wallet.id, bookingId } })

  return { creditId: wallet.id, sessionsRemaining: updated.sessions_remaining }
}

export async function adminReturnCredit(input) {
  const { bookingId } = input
  return withTransaction(pool, async (client) => adminReturnCreditInTransaction(client, { bookingId }))
}

/**
 * Late cancellation after a credit was consumed: **no** balance change; audit log only.
 * Caller supplies an open transaction (`client`) with the booking row lock held.
 *
 * @param {import('pg').PoolClient} client
 * @param {object} input
 * @param {string} input.bookingId
 */
export async function logLateCancellationForfeitInTransaction(client, input) {
  const { bookingId } = input

  const booking = await lockBookingById(client, bookingId)
  if (!booking) {
    throw new CreditDomainError('BOOKING_NOT_FOUND', 'Booking not found')
  }

  if (!booking.charged_credit_id) {
    throw new CreditDomainError('NO_CHARGE_RECORDED', 'No consumed credit to forfeit for this booking')
  }

  if (booking.credit_returned_at) {
    throw new CreditDomainError('CREDIT_ALREADY_RETURNED', 'Credit was already returned; cannot forfeit')
  }

  await insertLedgerEntry(client, {
    userId: booking.user_id,
    creditId: booking.charged_credit_id,
    bookingId,
    entryType: LEDGER_ENTRY_TYPE.FORFEIT_LATE_CANCEL,
    delta: 0,
    note: 'Late cancellation — credit not returned',
  })

  return { creditId: booking.charged_credit_id }
}

/**
 * Late cancellation after a credit was consumed: **no** balance change; audit log only.
 *
 * @param {object} input
 * @param {string} input.bookingId
 */
export async function logLateCancellationForfeit(input) {
  return withTransaction(pool, async (client) => logLateCancellationForfeitInTransaction(client, input))
}

/**
 * No-show audit (delta 0) — assumes booking locked in the caller transaction after status=no_show.
 *
 * @param {import('pg').PoolClient} client
 * @param {object} input
 * @param {string} input.bookingId
 */
export async function logNoShowForfeitInTransaction(client, input) {
  const { bookingId } = input

  const booking = await lockBookingById(client, bookingId)
  if (!booking) {
    throw new CreditDomainError('BOOKING_NOT_FOUND', 'Booking not found')
  }

  if (!booking.charged_credit_id) {
    throw new CreditDomainError('NO_CHARGE_RECORDED', 'No consumed credit to forfeit for this booking')
  }

  if (booking.credit_returned_at) {
    throw new CreditDomainError('CREDIT_ALREADY_RETURNED', 'Credit was already returned; cannot forfeit')
  }

  await insertLedgerEntry(client, {
    userId: booking.user_id,
    creditId: booking.charged_credit_id,
    bookingId,
    entryType: LEDGER_ENTRY_TYPE.FORFEIT_NO_SHOW,
    delta: 0,
    note: 'No-show — credit not returned',
  })

  return { creditId: booking.charged_credit_id }
}

/**
 * No-show after a credit was consumed: **no** balance change; audit log only.
 *
 * @param {object} input
 * @param {string} input.bookingId
 */
export async function logNoShowForfeit(input) {
  return withTransaction(pool, async (client) => logNoShowForfeitInTransaction(client, input))
}

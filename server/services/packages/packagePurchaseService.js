import { withTransaction } from '../../db/transaction.js'
import { LEDGER_ENTRY_TYPE } from '../credits/constants.js'
import { insertLedgerEntry } from '../credits/ledgerRepository.js'
import { BookingValidationError } from '../bookings/errors.js'
import { lockCreditPackageById } from './creditPackageRepository.js'

/**
 * Inserts a new credit wallet row for an extra package (plan_id NULL, package_id set, expires_at from catalog).
 *
 * @param {import('pg').PoolClient} client
 * @param {{ userId: string; packageId: string }} input
 */
export async function grantExtraPackageCreditsInTransaction(client, input) {
  const { userId, packageId } = input

  const pkg = await lockCreditPackageById(client, packageId)
  if (!pkg) {
    throw new BookingValidationError('PACKAGE_NOT_FOUND', 'This package does not exist.', 404)
  }
  if (!pkg.is_active) {
    throw new BookingValidationError('PACKAGE_INACTIVE', 'This package is not available for purchase.', 409)
  }

  const sessions = Number(pkg.sessions_included)
  const validityDays = Number(pkg.validity_days)

  const ins = await client.query(
    `INSERT INTO credits (user_id, plan_id, package_id, sessions_remaining, expires_at)
     VALUES ($1, NULL, $2, $3, now() + ($4::int * interval '1 day'))
     RETURNING id,
               user_id,
               plan_id,
               package_id,
               sessions_remaining,
               expires_at,
               created_at`,
    [userId, packageId, sessions, validityDays],
  )

  const wallet = ins.rows[0]

  await insertLedgerEntry(client, {
    userId,
    creditId: wallet.id,
    bookingId: null,
    entryType: LEDGER_ENTRY_TYPE.GRANT,
    delta: sessions,
    note: `Extra package purchased: ${pkg.name}`,
  })

  return {
    wallet,
    packageName: pkg.name,
    sessionsGranted: sessions,
  }
}

/**
 * Standalone purchase (e.g. member dashboard): always opens a new wallet row for the pack.
 *
 * @param {import('pg').Pool} pool
 * @param {{ userId: string; packageId: string }} input
 */
export async function purchaseExtraPackageForMember(pool, input) {
  return withTransaction(pool, async (client) => {
    return grantExtraPackageCreditsInTransaction(client, input)
  })
}

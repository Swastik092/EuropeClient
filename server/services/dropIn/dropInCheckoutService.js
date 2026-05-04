import { env } from '../../config/env.js'
import { pool } from '../../config/database.js'
import { getStripeClient } from '../../config/stripe.js'
import { BookingValidationError } from '../bookings/errors.js'
import { selectBookingPolicy } from '../bookings/bookingPolicyRepository.js'
import { computeDropInAvailability } from '../classes/dropInClassRepository.js'

function normalizeEmail(raw) {
  return String(raw ?? '')
    .trim()
    .toLowerCase()
}

function normalizePhone(raw) {
  return String(raw ?? '').trim().slice(0, 64)
}

function normalizeName(raw) {
  return String(raw ?? '').trim().slice(0, 255)
}

/**
 * @param {import('pg').PoolClient} client
 * @param {object} classRow locked row
 */
async function assertDropInCheckoutAllowed(client, classRow) {
  if (classRow.cancelled_at != null) {
    throw new BookingValidationError(
      'CLASS_CANCELLED',
      'This session was cancelled and is no longer available for drop-in.',
      409,
    )
  }

  const policy = await selectBookingPolicy(client)
  if (!policy) {
    throw new BookingValidationError(
      'POLICY_MISSING',
      'Booking is temporarily unavailable (configuration).',
      503,
    )
  }

  if (classRow.starts_at <= new Date()) {
    throw new BookingValidationError('CLASS_STARTED', 'This class has already started.', 409)
  }
  if (classRow.starts_at >= classRow.ends_at) {
    throw new BookingValidationError('CLASS_INVALID_SCHEDULE', 'This class has an invalid schedule.', 409)
  }

  const windowOk = await client.query(
    `SELECT ($1::timestamptz > now()
             AND $1::timestamptz <= now() + make_interval(days => $2::int)) AS ok`,
    [classRow.starts_at, policy.booking_window_days],
  )
  if (!windowOk.rows[0]?.ok) {
    throw new BookingValidationError(
      'BOOKING_OUTSIDE_WINDOW',
      `Drop-in registration is only open for classes starting within the next ${policy.booking_window_days} day(s).`,
    )
  }

  const dropCap = Number(classRow.drop_in_capacity)
  const price = Number(classRow.drop_in_price_cents)
  if (dropCap < 1 || price < 1) {
    throw new BookingValidationError(
      'DROP_IN_NOT_AVAILABLE',
      'Drop-in registration is not enabled for this class.',
      409,
    )
  }

  const avail = await computeDropInAvailability(client, classRow)
  if (avail.totalSeatsLeft < 1) {
    throw new BookingValidationError('CLASS_FULL', 'This class is full.', 409)
  }
  if (avail.dropSlotsLeft < 1) {
    throw new BookingValidationError(
      'DROP_IN_FULL',
      'All drop-in spots for this class are taken.',
      409,
    )
  }
}

/**
 * @param {{
 *   classId: string
 *   guestFullName: string
 *   guestEmail: string
 *   guestPhone: string
 *   termsAccepted: boolean
 * }} input
 */
export async function createDropInStripeCheckoutSession(input) {
  const stripe = getStripeClient()
  if (!stripe) {
    throw new BookingValidationError(
      'STRIPE_NOT_CONFIGURED',
      'Online payments are not configured on this server.',
      503,
    )
  }

  if (!input.termsAccepted) {
    throw new BookingValidationError(
      'TERMS_REQUIRED',
      'You must accept the terms to continue.',
      400,
    )
  }

  const guestFullName = normalizeName(input.guestFullName)
  const guestEmail = normalizeEmail(input.guestEmail)
  const guestPhone = normalizePhone(input.guestPhone)

  if (guestFullName.length < 2) {
    throw new BookingValidationError('INVALID_NAME', 'Please enter your full name.', 400)
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail)) {
    throw new BookingValidationError('INVALID_EMAIL', 'Please enter a valid email address.', 400)
  }
  if (guestPhone.length < 6) {
    throw new BookingValidationError('INVALID_PHONE', 'Please enter a valid phone number.', 400)
  }

  const client = await pool.connect()
  /** @type {object | null} */
  let row = null
  try {
    await client.query('BEGIN')
    const classRow = await client.query(
      `SELECT id,
              title,
              coach_name,
              starts_at,
              ends_at,
              capacity::int AS capacity,
              drop_in_capacity::int AS drop_in_capacity,
              drop_in_price_cents::int AS drop_in_price_cents,
              cancelled_at
         FROM classes
        WHERE id = $1
        FOR UPDATE`,
      [input.classId],
    )
    row = classRow.rows[0]
    if (!row) {
      await client.query('ROLLBACK')
      throw new BookingValidationError('CLASS_NOT_FOUND', 'Class not found.', 404)
    }

    await assertDropInCheckoutAllowed(client, row)
    await client.query('COMMIT')
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    throw err
  } finally {
    client.release()
  }

  const priceCents = Number(row.drop_in_price_cents)
  const title = String(row.title)

  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    customer_email: guestEmail,
    client_reference_id: `${row.id}:${guestEmail}`,
    success_url: `${env.publicSiteUrl}/?page=drop-in&dropInSuccess=1&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${env.publicSiteUrl}/?page=drop-in&dropInCancel=1`,
    metadata: {
      kind: 'drop_in',
      classId: row.id,
      guestEmail,
      guestFullName,
      guestPhone,
      termsAccepted: 'true',
    },
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: 'eur',
          unit_amount: priceCents,
          product_data: {
            name: `Drop-in: ${title}`,
            description: 'Single session — Halterofilia Barcelona',
          },
        },
      },
    ],
  })

  return {
    checkoutUrl: session.url,
    sessionId: session.id,
  }
}

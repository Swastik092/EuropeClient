import { getWaitlistAssignmentMode, getWaitlistConfirmationTimeoutSeconds } from '../../config/waitlist.js'
import { BookingValidationError } from '../bookings/errors.js'
import { createConfirmedBookingAtomic } from '../bookings/bookingFulfillment.js'
import {
  lockClassRowForUpdate,
  countAvailableBookingSlots,
} from '../bookings/bookingWriteRepository.js'
import { CreditDomainError } from '../credits/errors.js'
import { sendWaitlistConfirmationRequest } from '../notifications/emailService.js'
import { fetchUserBrief } from '../payments/paymentWebhookRepository.js'
import {
  acceptWaitlistEntry,
  expireStaleWaitlistOffers,
  expireWaitlistEntry,
  lockNextQueuedWaitlistEntry,
  offerWaitlistEntry,
} from './waitlistRepository.js'

function formatClassSchedule(classRow) {
  try {
    return new Intl.DateTimeFormat('es-ES', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(classRow.starts_at))
  } catch {
    return String(classRow.starts_at)
  }
}

/**
 * Expires overdue confirmation offers (FIFO timeout), then drains the waitlist into
 * free slots: auto-book or offer confirmation per config.
 *
 * @param {import('pg').PoolClient} client
 * @param {string} classId
 */
export async function sweepWaitlistForClass(client, classId) {
  const mode = getWaitlistAssignmentMode()
  const confirmSeconds = getWaitlistConfirmationTimeoutSeconds()

  // Bounded passes: each iteration either expires someone, books, or offers — avoid rare spin.
  for (let guard = 0; guard < 64; guard += 1) {
    await expireStaleWaitlistOffers(client, classId)

    const classRow = await lockClassRowForUpdate(client, classId)
    if (!classRow) return

    const available = await countAvailableBookingSlots(client, classId, classRow.capacity)
    if (available <= 0) return

    const next = await lockNextQueuedWaitlistEntry(client, classId)
    if (!next) return

    if (mode === 'confirmation') {
      const deadline = new Date(Date.now() + confirmSeconds * 1000)
      const offered = await offerWaitlistEntry(client, { entryId: next.id, deadlineIso: deadline })
      if (!offered) continue

      const user = await fetchUserBrief(client, next.user_id)
      if (user?.email) {
        void sendWaitlistConfirmationRequest({
          to: user.email,
          memberName: user.full_name || user.email.split('@')[0],
          className: classRow.title,
          classDateTime: formatClassSchedule(classRow),
          confirmDeadlineIso: deadline.toISOString(),
        }).catch((err) => {
          console.warn('waitlist confirmation email skipped:', err?.message ?? err)
        })
      }
      continue
    }

    try {
      const booking = await createConfirmedBookingAtomic(client, {
        userId: next.user_id,
        classId,
      })
      await acceptWaitlistEntry(client, { entryId: next.id, bookingId: booking.id })
    } catch (err) {
      if (err instanceof BookingValidationError || err instanceof CreditDomainError) {
        await expireWaitlistEntry(client, next.id)
        continue
      }
      throw err
    }
  }
}

import { pool } from '../config/database.js'
import { withTransaction } from '../db/transaction.js'
import { assertUuid } from '../validators/requestValidators.js'
import { assertAdminConfigSecret } from '../utils/adminConfigAuth.js'
import {
  selectAdminClassesWithDropIn,
  updateClassDropInSettings,
} from '../services/classes/dropInClassRepository.js'
import { lockClassRowForUpdate } from '../services/bookings/bookingWriteRepository.js'
import { logAudit } from '../services/audit/auditService.js'

export async function getAdminClassesSchedule(req, res, next) {
  try {
    assertAdminConfigSecret(req)

    const rows = await selectAdminClassesWithDropIn(pool)
    const classes = rows.map((r) => ({
      id: r.id,
      title: r.title,
      coachName: r.coach_name,
      startsAt: r.starts_at,
      endsAt: r.ends_at,
      capacity: r.capacity,
      dropInCapacity: r.drop_in_capacity,
      dropInPriceCents: r.drop_in_price_cents,
      updatedAt: r.updated_at,
      scheduleId: r.schedule_id,
      occurrenceLocalDate: r.occurrence_local_date,
      cancelledAt: r.cancelled_at,
    }))
    return res.status(200).json({ classes })
  } catch (err) {
    return next(err)
  }
}

export async function patchAdminClassDropIn(req, res, next) {
  try {
    assertAdminConfigSecret(req)

    const { classId } = req.params
    assertUuid(classId, 'classId')

    const capRaw = req.body?.dropInCapacity ?? req.body?.drop_in_capacity
    const priceRaw = req.body?.dropInPriceCents ?? req.body?.drop_in_price_cents

    if (capRaw === undefined || capRaw === null || priceRaw === undefined || priceRaw === null) {
      return res.status(400).json({
        error: {
          code: 'MISSING_FIELDS',
          message: 'dropInCapacity and dropInPriceCents are required.',
        },
      })
    }

    const dropInCapacity = typeof capRaw === 'string' ? Number.parseInt(capRaw, 10) : Number(capRaw)
    const dropInPriceCents =
      typeof priceRaw === 'string' ? Number.parseInt(priceRaw, 10) : Number(priceRaw)

    if (!Number.isInteger(dropInCapacity) || dropInCapacity < 0 || dropInCapacity > 500) {
      return res.status(400).json({
        error: { code: 'INVALID_DROP_IN_CAPACITY', message: 'dropInCapacity must be an integer 0–500.' },
      })
    }
    if (!Number.isInteger(dropInPriceCents) || dropInPriceCents < 0 || dropInPriceCents > 500_000) {
      return res.status(400).json({
        error: { code: 'INVALID_PRICE', message: 'dropInPriceCents must be a non-negative integer.' },
      })
    }

    const updated = await withTransaction(pool, async (client) => {
      const locked = await lockClassRowForUpdate(client, classId)
      if (!locked) {
        throw new BookingValidationError('CLASS_NOT_FOUND', 'Class not found.', 404)
      }
      if (dropInCapacity > Number(locked.capacity)) {
        throw new BookingValidationError(
          'DROP_IN_CAPACITY_TOO_HIGH',
          'dropInCapacity cannot exceed class capacity.',
          400,
        )
      }
      return updateClassDropInSettings(client, classId, dropInCapacity, dropInPriceCents)
    })

    if (!updated) {
      return res.status(404).json({ error: { code: 'CLASS_NOT_FOUND', message: 'Class not found.' } })
    }

    await logAudit(pool, { actionType: 'ADMIN_CLASS_UPDATED', metadata: { classId, dropInCapacity, dropInPriceCents } })

    return res.status(200).json({
      class: {
        id: updated.id,
        title: updated.title,
        capacity: updated.capacity,
        dropInCapacity: updated.drop_in_capacity,
        dropInPriceCents: updated.drop_in_price_cents,
        startsAt: updated.starts_at,
      },
    })
  } catch (err) {
    return next(err)
  }
}

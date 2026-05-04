import { pool } from '../config/database.js'
import { withTransaction } from '../db/transaction.js'
import { assertUuid } from '../validators/requestValidators.js'
import { assertLocalCalendarDateYYYYMMDD } from '../validators/coachValidators.js'
import { assertAdminConfigSecret } from '../utils/adminConfigAuth.js'
import { selectBookingPolicy } from '../services/bookings/bookingPolicyRepository.js'
import {
  deleteGymClosure,
  deleteScheduleException,
  insertClassSchedule,
  insertGymClosure,
  insertOneOffClass,
  insertScheduleException,
  selectAllGymClosures,
  selectAllSchedules,
  selectExceptionsForSchedule,
  updateClassSchedule,
} from '../services/scheduling/scheduleRepository.js'
import {
  materializeActiveSchedules,
  materializeScheduleById,
} from '../services/scheduling/scheduleMaterializationService.js'

function mapScheduleRow(r) {
  return {
    id: r.id,
    title: r.title,
    coachName: r.coach_name,
    capacity: r.capacity,
    dropInCapacity: r.drop_in_capacity,
    dropInPriceCents: r.drop_in_price_cents,
    timezone: r.timezone,
    recurrenceWeekday: r.recurrence_weekday,
    localStartTime: r.local_start_time,
    durationMinutes: r.duration_minutes,
    recurrenceStartDate: r.recurrence_start_date,
    recurrenceEndDate: r.recurrence_end_date,
    isActive: r.is_active,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }
}

function mapExceptionRow(r) {
  return {
    id: r.id,
    scheduleId: r.schedule_id,
    exceptionDate: r.exception_date,
    exceptionKind: r.exception_kind,
    overrideLocalStartTime: r.override_local_start_time,
    overrideDurationMinutes: r.override_duration_minutes,
    overrideTitle: r.override_title,
    overrideCoachName: r.override_coach_name,
    overrideCapacity: r.override_capacity,
    overrideDropInCapacity: r.override_drop_in_capacity,
    overrideDropInPriceCents: r.override_drop_in_price_cents,
    note: r.note,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }
}

export async function getAdminSchedules(req, res, next) {
  try {
    assertAdminConfigSecret(req)
    const rows = await selectAllSchedules(pool)
    return res.status(200).json({ schedules: rows.map(mapScheduleRow) })
  } catch (err) {
    return next(err)
  }
}

export async function postAdminRecurringSchedule(req, res, next) {
  try {
    assertAdminConfigSecret(req)

    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : ''
    if (title.length < 2) {
      return res.status(400).json({ error: { code: 'INVALID_TITLE', message: 'title is required.' } })
    }

    const coachName =
      typeof req.body?.coachName === 'string'
        ? req.body.coachName.trim()
        : typeof req.body?.coach_name === 'string'
          ? req.body.coach_name.trim()
          : null

    const capacity = Number(req.body?.capacity)
    if (!Number.isInteger(capacity) || capacity < 1) {
      return res.status(400).json({ error: { code: 'INVALID_CAPACITY', message: 'capacity must be ≥ 1.' } })
    }

    const dropInCapacity = Number(req.body?.dropInCapacity ?? req.body?.drop_in_capacity ?? 0)
    const dropInPriceCents = Number(req.body?.dropInPriceCents ?? req.body?.drop_in_price_cents ?? 0)
    if (!Number.isInteger(dropInCapacity) || dropInCapacity < 0 || dropInCapacity > capacity) {
      return res.status(400).json({
        error: { code: 'INVALID_DROP_IN_CAPACITY', message: 'dropInCapacity must be 0..capacity.' },
      })
    }
    if (!Number.isInteger(dropInPriceCents) || dropInPriceCents < 0) {
      return res.status(400).json({ error: { code: 'INVALID_PRICE', message: 'dropInPriceCents invalid.' } })
    }

    const recurrenceWeekday = Number(req.body?.recurrenceWeekday ?? req.body?.recurrence_weekday)
    if (!Number.isInteger(recurrenceWeekday) || recurrenceWeekday < 1 || recurrenceWeekday > 7) {
      return res.status(400).json({
        error: {
          code: 'INVALID_WEEKDAY',
          message: 'recurrenceWeekday must be 1–7 (ISO: Monday=1, Sunday=7).',
        },
      })
    }

    const localStartTimeRaw = req.body?.localStartTime ?? req.body?.local_start_time
    if (typeof localStartTimeRaw !== 'string' || !localStartTimeRaw.trim()) {
      return res.status(400).json({
        error: { code: 'INVALID_TIME', message: 'localStartTime is required (e.g. 19:00 or 19:00:00).' },
      })
    }
    const localStartTime = localStartTimeRaw.trim()

    const durationMinutes = Number(req.body?.durationMinutes ?? req.body?.duration_minutes)
    if (!Number.isInteger(durationMinutes) || durationMinutes < 15 || durationMinutes > 1440) {
      return res.status(400).json({
        error: { code: 'INVALID_DURATION', message: 'durationMinutes must be 15–1440.' },
      })
    }

    const recurrenceStartDate = assertLocalCalendarDateYYYYMMDD(
      String(req.body?.recurrenceStartDate ?? req.body?.recurrence_start_date ?? ''),
      'recurrenceStartDate',
    )

    let recurrenceEndDate = null
    const endRaw = req.body?.recurrenceEndDate ?? req.body?.recurrence_end_date
    if (endRaw != null && endRaw !== '') {
      recurrenceEndDate = assertLocalCalendarDateYYYYMMDD(String(endRaw), 'recurrenceEndDate')
    }

    let timezone =
      typeof req.body?.timezone === 'string' && req.body.timezone.trim()
        ? req.body.timezone.trim()
        : null
    if (!timezone) {
      const policy = await selectBookingPolicy(pool)
      timezone = policy?.calendar_timezone ?? 'Europe/Madrid'
    }

    const row = await withTransaction(pool, async (client) => {
      return insertClassSchedule(client, {
        title,
        coachName,
        capacity,
        dropInCapacity,
        dropInPriceCents,
        timezone,
        recurrenceWeekday,
        localStartTime,
        durationMinutes,
        recurrenceStartDate,
        recurrenceEndDate,
        isActive: true,
      })
    })

    await materializeScheduleById(pool, row.id)

    return res.status(201).json({ schedule: mapScheduleRow(row) })
  } catch (err) {
    if (/** @type {any} */ (err).code === 'INVALID_CALENDAR_DATE') {
      return res.status(400).json({ error: { code: err.code, message: err.message } })
    }
    return next(err)
  }
}

export async function patchAdminRecurringSchedule(req, res, next) {
  try {
    assertAdminConfigSecret(req)
    const { scheduleId } = req.params
    assertUuid(scheduleId, 'scheduleId')

    const patch = {}
    if (req.body?.isActive !== undefined) patch.isActive = Boolean(req.body.isActive)
    if (req.body?.recurrenceEndDate !== undefined || req.body?.recurrence_end_date !== undefined) {
      const v = req.body?.recurrenceEndDate ?? req.body?.recurrence_end_date
      patch.recurrenceEndDate = v === null || v === '' ? null : assertLocalCalendarDateYYYYMMDD(String(v), 'recurrenceEndDate')
    }
    if (typeof req.body?.title === 'string') patch.title = req.body.title.trim()
    if (req.body?.coachName !== undefined || req.body?.coach_name !== undefined) {
      const c = req.body?.coachName ?? req.body?.coach_name
      patch.coachName = c == null ? null : String(c).trim()
    }
    if (req.body?.capacity !== undefined) patch.capacity = Number(req.body.capacity)
    if (req.body?.dropInCapacity !== undefined || req.body?.drop_in_capacity !== undefined) {
      patch.dropInCapacity = Number(req.body?.dropInCapacity ?? req.body?.drop_in_capacity)
    }
    if (req.body?.dropInPriceCents !== undefined || req.body?.drop_in_price_cents !== undefined) {
      patch.dropInPriceCents = Number(req.body?.dropInPriceCents ?? req.body?.drop_in_price_cents)
    }

    const updated = await withTransaction(pool, async (client) => {
      return updateClassSchedule(client, scheduleId, patch)
    })

    if (!updated) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Schedule not found.' } })
    }

    await materializeScheduleById(pool, scheduleId)

    return res.status(200).json({ schedule: mapScheduleRow(updated) })
  } catch (err) {
    if (/** @type {any} */ (err).code === 'INVALID_CALENDAR_DATE') {
      return res.status(400).json({ error: { code: err.code, message: err.message } })
    }
    return next(err)
  }
}

export async function getAdminScheduleExceptions(req, res, next) {
  try {
    assertAdminConfigSecret(req)
    const { scheduleId } = req.params
    assertUuid(scheduleId, 'scheduleId')
    const rows = await selectExceptionsForSchedule(pool, scheduleId)
    return res.status(200).json({ exceptions: rows.map(mapExceptionRow) })
  } catch (err) {
    return next(err)
  }
}

export async function postAdminScheduleException(req, res, next) {
  try {
    assertAdminConfigSecret(req)
    const { scheduleId } = req.params
    assertUuid(scheduleId, 'scheduleId')

    const exceptionDate = assertLocalCalendarDateYYYYMMDD(
      String(req.body?.exceptionDate ?? req.body?.exception_date ?? ''),
      'exceptionDate',
    )

    const kind = String(req.body?.exceptionKind ?? req.body?.exception_kind ?? '').toLowerCase()
    if (kind !== 'cancelled' && kind !== 'override') {
      return res.status(400).json({
        error: { code: 'INVALID_KIND', message: 'exceptionKind must be cancelled or override.' },
      })
    }

    const row = {
      scheduleId,
      exceptionDate,
      exceptionKind: kind,
      overrideLocalStartTime: null,
      overrideDurationMinutes: null,
      overrideTitle: null,
      overrideCoachName: null,
      overrideCapacity: null,
      overrideDropInCapacity: null,
      overrideDropInPriceCents: null,
      note: typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 2000) : null,
    }

    if (kind === 'override') {
      const t = req.body?.overrideLocalStartTime ?? req.body?.override_local_start_time
      if (typeof t !== 'string' || !t.trim()) {
        return res.status(400).json({
          error: { code: 'INVALID_OVERRIDE', message: 'overrideLocalStartTime required for override.' },
        })
      }
      row.overrideLocalStartTime = t.trim()
      const dm = Number(req.body?.overrideDurationMinutes ?? req.body?.override_duration_minutes)
      if (!Number.isInteger(dm) || dm < 15 || dm > 1440) {
        return res.status(400).json({
          error: { code: 'INVALID_OVERRIDE', message: 'overrideDurationMinutes required (15–1440).' },
        })
      }
      row.overrideDurationMinutes = dm
      if (req.body?.overrideTitle != null) row.overrideTitle = String(req.body.overrideTitle).trim()
      if (req.body?.overrideCoachName != null) row.overrideCoachName = String(req.body.overrideCoachName).trim()
      if (req.body?.overrideCapacity != null) {
        row.overrideCapacity = Number(req.body.overrideCapacity)
        if (!Number.isInteger(row.overrideCapacity) || row.overrideCapacity < 1) {
          return res.status(400).json({
            error: { code: 'INVALID_CAPACITY', message: 'overrideCapacity invalid.' },
          })
        }
      }
      if (req.body?.overrideDropInCapacity != null) {
        row.overrideDropInCapacity = Number(req.body.overrideDropInCapacity)
      }
      if (req.body?.overrideDropInPriceCents != null) {
        row.overrideDropInPriceCents = Number(req.body.overrideDropInPriceCents)
      }
      if (
        row.overrideCapacity != null &&
        row.overrideDropInCapacity != null &&
        row.overrideDropInCapacity > row.overrideCapacity
      ) {
        return res.status(400).json({
          error: { code: 'INVALID_DROP_IN', message: 'overrideDropInCapacity cannot exceed overrideCapacity.' },
        })
      }
    }

    const saved = await withTransaction(pool, async (client) => {
      return insertScheduleException(client, row)
    })

    await materializeScheduleById(pool, scheduleId)

    return res.status(201).json({ exception: mapExceptionRow(saved) })
  } catch (err) {
    if (/** @type {any} */ (err).code === 'INVALID_CALENDAR_DATE') {
      return res.status(400).json({ error: { code: err.code, message: err.message } })
    }
    return next(err)
  }
}

export async function deleteAdminScheduleException(req, res, next) {
  try {
    assertAdminConfigSecret(req)
    const { scheduleId, exceptionDate } = req.params
    assertUuid(scheduleId, 'scheduleId')
    assertLocalCalendarDateYYYYMMDD(exceptionDate, 'exceptionDate')

    await withTransaction(pool, async (client) => {
      await deleteScheduleException(client, scheduleId, exceptionDate)
    })

    await materializeScheduleById(pool, scheduleId)

    return res.status(204).send()
  } catch (err) {
    if (/** @type {any} */ (err).code === 'INVALID_CALENDAR_DATE') {
      return res.status(400).json({ error: { code: err.code, message: err.message } })
    }
    return next(err)
  }
}

export async function getAdminGymClosures(req, res, next) {
  try {
    assertAdminConfigSecret(req)
    const rows = await selectAllGymClosures(pool)
    return res.status(200).json({
      closures: rows.map((r) => ({
        closureDate: r.closure_date,
        label: r.label,
        createdAt: r.created_at,
      })),
    })
  } catch (err) {
    return next(err)
  }
}

export async function postAdminGymClosure(req, res, next) {
  try {
    assertAdminConfigSecret(req)
    const closureDate = assertLocalCalendarDateYYYYMMDD(
      String(req.body?.closureDate ?? req.body?.closure_date ?? ''),
      'closureDate',
    )
    const label =
      typeof req.body?.label === 'string' ? req.body.label.trim().slice(0, 255) : null

    await withTransaction(pool, async (client) => {
      await insertGymClosure(client, closureDate, label)
    })

    await materializeActiveSchedules(pool)

    return res.status(201).json({ closure: { closureDate, label } })
  } catch (err) {
    if (/** @type {any} */ (err).code === 'INVALID_CALENDAR_DATE') {
      return res.status(400).json({ error: { code: err.code, message: err.message } })
    }
    return next(err)
  }
}

export async function deleteAdminGymClosure(req, res, next) {
  try {
    assertAdminConfigSecret(req)
    const { closureDate } = req.params
    assertLocalCalendarDateYYYYMMDD(closureDate, 'closureDate')

    await withTransaction(pool, async (client) => {
      await deleteGymClosure(client, closureDate)
    })

    await materializeActiveSchedules(pool)

    return res.status(204).send()
  } catch (err) {
    if (/** @type {any} */ (err).code === 'INVALID_CALENDAR_DATE') {
      return res.status(400).json({ error: { code: err.code, message: err.message } })
    }
    return next(err)
  }
}

export async function postAdminMaterializeSchedules(req, res, next) {
  try {
    assertAdminConfigSecret(req)
    const horizon = req.body?.horizonDays != null ? Number(req.body.horizonDays) : undefined
    await materializeActiveSchedules(pool, { horizonDays: horizon })
    return res.status(200).json({ ok: true })
  } catch (err) {
    return next(err)
  }
}

export async function postAdminOneTimeClass(req, res, next) {
  try {
    assertAdminConfigSecret(req)

    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : ''
    if (title.length < 2) {
      return res.status(400).json({ error: { code: 'INVALID_TITLE', message: 'title is required.' } })
    }

    const coachName =
      typeof req.body?.coachName === 'string'
        ? req.body.coachName.trim()
        : typeof req.body?.coach_name === 'string'
          ? req.body.coach_name.trim()
          : null

    const startsAtRaw = req.body?.startsAt ?? req.body?.starts_at
    const endsAtRaw = req.body?.endsAt ?? req.body?.ends_at
    if (typeof startsAtRaw !== 'string' || typeof endsAtRaw !== 'string') {
      return res.status(400).json({
        error: { code: 'INVALID_RANGE', message: 'startsAt and endsAt ISO timestamps required.' },
      })
    }

    const startsAt = new Date(startsAtRaw)
    const endsAt = new Date(endsAtRaw)
    if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime()) || startsAt >= endsAt) {
      return res.status(400).json({ error: { code: 'INVALID_RANGE', message: 'Invalid startsAt/endsAt.' } })
    }

    const capacity = Number(req.body?.capacity)
    if (!Number.isInteger(capacity) || capacity < 1) {
      return res.status(400).json({ error: { code: 'INVALID_CAPACITY', message: 'capacity must be ≥ 1.' } })
    }

    const dropInCapacity = Number(req.body?.dropInCapacity ?? req.body?.drop_in_capacity ?? 0)
    const dropInPriceCents = Number(req.body?.dropInPriceCents ?? req.body?.drop_in_price_cents ?? 0)
    if (!Number.isInteger(dropInCapacity) || dropInCapacity < 0 || dropInCapacity > capacity) {
      return res.status(400).json({
        error: { code: 'INVALID_DROP_IN_CAPACITY', message: 'dropInCapacity must be 0..capacity.' },
      })
    }
    if (!Number.isInteger(dropInPriceCents) || dropInPriceCents < 0) {
      return res.status(400).json({ error: { code: 'INVALID_PRICE', message: 'dropInPriceCents invalid.' } })
    }

    const created = await withTransaction(pool, async (client) => {
      return insertOneOffClass(client, {
        title,
        coachName,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
        capacity,
        dropInCapacity,
        dropInPriceCents,
      })
    })

    return res.status(201).json({
      class: {
        id: created.id,
        title: created.title,
        coachName: created.coach_name,
        startsAt: created.starts_at,
        endsAt: created.ends_at,
        capacity: created.capacity,
        dropInCapacity: created.drop_in_capacity,
        dropInPriceCents: created.drop_in_price_cents,
      },
    })
  } catch (err) {
    return next(err)
  }
}

export async function patchAdminCancelClassOccurrence(req, res, next) {
  try {
    assertAdminConfigSecret(req)
    const { classId } = req.params
    assertUuid(classId, 'classId')

    const updated = await withTransaction(pool, async (client) => {
      const result = await client.query(
        `UPDATE classes
            SET cancelled_at = COALESCE(cancelled_at, now()),
                updated_at = now()
          WHERE id = $1
          RETURNING id, title, starts_at, ends_at, cancelled_at, schedule_id, occurrence_local_date`,
        [classId],
      )
      const row = result.rows[0] ?? null
      if (row?.schedule_id && row?.occurrence_local_date) {
        await insertScheduleException(client, {
          scheduleId: row.schedule_id,
          exceptionDate: row.occurrence_local_date,
          exceptionKind: 'cancelled',
          note: 'Occurrence cancelled via admin',
        })
      }
      return row
    })

    if (!updated) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Class not found.' } })
    }

    if (updated.schedule_id) {
      await materializeScheduleById(pool, updated.schedule_id)
    }

    return res.status(200).json({
      class: {
        id: updated.id,
        title: updated.title,
        startsAt: updated.starts_at,
        endsAt: updated.ends_at,
        cancelledAt: updated.cancelled_at,
        scheduleId: updated.schedule_id,
        occurrenceLocalDate: updated.occurrence_local_date,
      },
    })
  } catch (err) {
    return next(err)
  }
}

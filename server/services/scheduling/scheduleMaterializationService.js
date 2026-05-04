import { DateTime } from 'luxon'
import { env } from '../../config/env.js'
import {
  computeZonedBounds,
  insertMaterializedClass,
  isGymClosedOnDate,
  selectAllActiveSchedules,
  selectExceptionForScheduleDate,
  selectMaterializedOccurrence,
  selectScheduleById,
  updateMaterializedClass,
} from './scheduleRepository.js'

/**
 * Mark occurrence cancelled if it exists (idempotent).
 * @param {import('pg').PoolClient} client
 * @param {string} classId
 */
async function markClassCancelled(client, classId) {
  await client.query(
    `UPDATE classes SET cancelled_at = COALESCE(cancelled_at, now()), updated_at = now() WHERE id = $1`,
    [classId],
  )
}

/**
 * @param {import('pg').PoolClient} client
 * @param {object} sch row from class_schedules
 * @param {string} isoDate YYYY-MM-DD in schedule timezone
 */
async function processOccurrenceDate(client, sch, isoDate) {
  const tz = sch.timezone || 'Europe/Madrid'

  if (await isGymClosedOnDate(client, isoDate)) {
    const occ = await selectMaterializedOccurrence(client, sch.id, isoDate)
    if (occ) await markClassCancelled(client, occ.id)
    return
  }

  const exc = await selectExceptionForScheduleDate(client, sch.id, isoDate)
  if (exc?.exception_kind === 'cancelled') {
    const occ = await selectMaterializedOccurrence(client, sch.id, isoDate)
    if (occ) await markClassCancelled(client, occ.id)
    return
  }

  let localStart = sch.local_start_time
  let duration = Number(sch.duration_minutes)
  let title = sch.title
  let coach = sch.coach_name
  let cap = Number(sch.capacity)
  let diCap = Number(sch.drop_in_capacity)
  let diPrice = Number(sch.drop_in_price_cents)

  if (exc?.exception_kind === 'override') {
    localStart = exc.override_local_start_time
    duration = Number(exc.override_duration_minutes)
    if (exc.override_title != null) title = exc.override_title
    if (exc.override_coach_name != null) coach = exc.override_coach_name
    if (exc.override_capacity != null) cap = Number(exc.override_capacity)
    if (exc.override_drop_in_capacity != null) diCap = Number(exc.override_drop_in_capacity)
    if (exc.override_drop_in_price_cents != null) diPrice = Number(exc.override_drop_in_price_cents)
  }

  if (diCap > cap) {
    diCap = cap
  }

  const bounds = await computeZonedBounds(client, isoDate, localStart, duration, tz)
  if (!bounds.startsAt || !bounds.endsAt) {
    return
  }

  const occ = await selectMaterializedOccurrence(client, sch.id, isoDate)
  if (occ) {
    await updateMaterializedClass(client, occ.id, {
      title,
      coachName: coach,
      startsAt: bounds.startsAt,
      endsAt: bounds.endsAt,
      capacity: cap,
      dropInCapacity: diCap,
      dropInPriceCents: diPrice,
      cancelledAt: null,
    })
  } else {
    await insertMaterializedClass(client, {
      title,
      coachName: coach,
      startsAt: bounds.startsAt,
      endsAt: bounds.endsAt,
      capacity: cap,
      dropInCapacity: diCap,
      dropInPriceCents: diPrice,
      scheduleId: sch.id,
      occurrenceLocalDate: isoDate,
    })
  }
}

/**
 * @param {import('pg').PoolClient} client
 * @param {object} sch
 * @param {number} horizonDays
 */
async function materializeSingleSchedule(client, sch, horizonDays) {
  const tz = sch.timezone || 'Europe/Madrid'
  const weekday = Number(sch.recurrence_weekday)
  const startDate = String(sch.recurrence_start_date)
  const endDate = sch.recurrence_end_date ? String(sch.recurrence_end_date) : null

  let cursor = DateTime.fromISO(startDate, { zone: tz }).startOf('day')
  const nowStart = DateTime.now().setZone(tz).startOf('day')
  if (cursor < nowStart) cursor = nowStart

  const horizonEnd = DateTime.now().setZone(tz).plus({ days: horizonDays }).endOf('day')
  let seriesEnd = horizonEnd
  if (endDate) {
    const ed = DateTime.fromISO(endDate, { zone: tz }).endOf('day')
    if (ed < seriesEnd) seriesEnd = ed
  }

  while (cursor <= seriesEnd) {
    if (cursor.weekday === weekday) {
      const isoDate = cursor.toISODate()
      if (isoDate) {
        await processOccurrenceDate(client, sch, isoDate)
      }
    }
    cursor = cursor.plus({ days: 1 })
  }
}

/**
 * Expands all active recurring schedules into `classes` rows within the horizon.
 *
 * @param {import('pg').Pool} pool
 * @param {{ horizonDays?: number }} [options]
 */
export async function materializeActiveSchedules(pool, options = {}) {
  const horizonDays = options.horizonDays ?? env.scheduleHorizonDays
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const schedules = await selectAllActiveSchedules(client)
    for (const sch of schedules) {
      await materializeSingleSchedule(client, sch, horizonDays)
    }
    await client.query('COMMIT')
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
}

/**
 * Materialize a single schedule (after create/update). Uses its own transaction.
 *
 * @param {import('pg').Pool} pool
 * @param {string} scheduleId
 */
export async function materializeScheduleById(pool, scheduleId) {
  const horizonDays = env.scheduleHorizonDays
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const sch = await selectScheduleById(client, scheduleId)
    if (sch && sch.is_active) {
      await materializeSingleSchedule(client, sch, horizonDays)
    }
    await client.query('COMMIT')
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
}

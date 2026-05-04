/**
 * @param {import('pg').PoolClient} client
 * @param {object} row
 */
export async function insertClassSchedule(client, row) {
  const result = await client.query(
    `INSERT INTO class_schedules (
       title,
       coach_name,
       capacity,
       drop_in_capacity,
       drop_in_price_cents,
       timezone,
       recurrence_weekday,
       local_start_time,
       duration_minutes,
       recurrence_start_date,
       recurrence_end_date,
       is_active
     )
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
     RETURNING *`,
    [
      row.title,
      row.coachName ?? null,
      row.capacity,
      row.dropInCapacity ?? 0,
      row.dropInPriceCents ?? 0,
      row.timezone,
      row.recurrenceWeekday,
      row.localStartTime,
      row.durationMinutes,
      row.recurrenceStartDate,
      row.recurrenceEndDate ?? null,
      row.isActive !== false,
    ],
  )
  return result.rows[0]
}

/**
 * @param {import('pg').Pool | import('pg').PoolClient} executor
 */
export async function selectAllActiveSchedules(executor) {
  const result = await executor.query(
    `SELECT *
       FROM class_schedules
      WHERE is_active = true
      ORDER BY recurrence_start_date ASC, title ASC`,
  )
  return result.rows
}

/**
 * @param {import('pg').Pool | import('pg').PoolClient} executor
 */
export async function selectAllSchedules(executor) {
  const result = await executor.query(
    `SELECT * FROM class_schedules ORDER BY created_at DESC`,
  )
  return result.rows
}

/**
 * @param {import('pg').Pool | import('pg').PoolClient} executor
 * @param {string} id
 */
export async function selectScheduleById(executor, id) {
  const result = await executor.query(`SELECT * FROM class_schedules WHERE id = $1`, [id])
  return result.rows[0] ?? null
}

/**
 * @param {import('pg').PoolClient} client
 * @param {string} scheduleId
 * @param {object} patch
 */
export async function updateClassSchedule(client, scheduleId, patch) {
  const fields = []
  const vals = []
  let i = 1

  if (patch.isActive !== undefined) {
    fields.push(`is_active = $${i++}`)
    vals.push(patch.isActive)
  }
  if (patch.recurrenceEndDate !== undefined) {
    fields.push(`recurrence_end_date = $${i++}`)
    vals.push(patch.recurrenceEndDate)
  }
  if (patch.title !== undefined) {
    fields.push(`title = $${i++}`)
    vals.push(patch.title)
  }
  if (patch.coachName !== undefined) {
    fields.push(`coach_name = $${i++}`)
    vals.push(patch.coachName)
  }
  if (patch.capacity !== undefined) {
    fields.push(`capacity = $${i++}`)
    vals.push(patch.capacity)
  }
  if (patch.dropInCapacity !== undefined) {
    fields.push(`drop_in_capacity = $${i++}`)
    vals.push(patch.dropInCapacity)
  }
  if (patch.dropInPriceCents !== undefined) {
    fields.push(`drop_in_price_cents = $${i++}`)
    vals.push(patch.dropInPriceCents)
  }

  if (fields.length === 0) return null

  fields.push('updated_at = now()')
  vals.push(scheduleId)

  const result = await client.query(
    `UPDATE class_schedules SET ${fields.join(', ')} WHERE id = $${i} RETURNING *`,
    vals,
  )
  return result.rows[0] ?? null
}

/**
 * @param {import('pg').PoolClient} client
 */
export async function insertGymClosure(client, closureDate, label) {
  const result = await client.query(
    `INSERT INTO gym_closure_dates (closure_date, label)
     VALUES ($1, $2)
     ON CONFLICT (closure_date) DO UPDATE SET label = COALESCE(EXCLUDED.label, gym_closure_dates.label)
     RETURNING *`,
    [closureDate, label ?? null],
  )
  return result.rows[0]
}

/**
 * @param {import('pg').PoolClient} client
 */
export async function deleteGymClosure(client, closureDate) {
  await client.query(`DELETE FROM gym_closure_dates WHERE closure_date = $1`, [closureDate])
}

/**
 * @param {import('pg').Pool | import('pg').PoolClient} executor
 */
export async function selectAllGymClosures(executor) {
  const result = await executor.query(
    `SELECT closure_date, label, created_at FROM gym_closure_dates ORDER BY closure_date ASC`,
  )
  return result.rows
}

/**
 * @param {import('pg').Pool | import('pg').PoolClient} executor
 */
export async function isGymClosedOnDate(executor, closureDate) {
  const result = await executor.query(
    `SELECT 1 FROM gym_closure_dates WHERE closure_date = $1 LIMIT 1`,
    [closureDate],
  )
  return result.rowCount > 0
}

/**
 * @param {import('pg').PoolClient} client
 */
export async function insertScheduleException(client, row) {
  const result = await client.query(
    `INSERT INTO schedule_exceptions (
       schedule_id,
       exception_date,
       exception_kind,
       override_local_start_time,
       override_duration_minutes,
       override_title,
       override_coach_name,
       override_capacity,
       override_drop_in_capacity,
       override_drop_in_price_cents,
       note
     )
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
     ON CONFLICT (schedule_id, exception_date) DO UPDATE SET
       exception_kind = EXCLUDED.exception_kind,
       override_local_start_time = EXCLUDED.override_local_start_time,
       override_duration_minutes = EXCLUDED.override_duration_minutes,
       override_title = EXCLUDED.override_title,
       override_coach_name = EXCLUDED.override_coach_name,
       override_capacity = EXCLUDED.override_capacity,
       override_drop_in_capacity = EXCLUDED.override_drop_in_capacity,
       override_drop_in_price_cents = EXCLUDED.override_drop_in_price_cents,
       note = EXCLUDED.note,
       updated_at = now()
     RETURNING *`,
    [
      row.scheduleId,
      row.exceptionDate,
      row.exceptionKind,
      row.overrideLocalStartTime ?? null,
      row.overrideDurationMinutes ?? null,
      row.overrideTitle ?? null,
      row.overrideCoachName ?? null,
      row.overrideCapacity ?? null,
      row.overrideDropInCapacity ?? null,
      row.overrideDropInPriceCents ?? null,
      row.note ?? null,
    ],
  )
  return result.rows[0]
}

/**
 * @param {import('pg').PoolClient} client
 */
export async function deleteScheduleException(client, scheduleId, exceptionDate) {
  await client.query(
    `DELETE FROM schedule_exceptions WHERE schedule_id = $1 AND exception_date = $2`,
    [scheduleId, exceptionDate],
  )
}

/**
 * @param {import('pg').Pool | import('pg').PoolClient} executor
 */
export async function selectExceptionsForSchedule(executor, scheduleId) {
  const result = await executor.query(
    `SELECT * FROM schedule_exceptions WHERE schedule_id = $1 ORDER BY exception_date ASC`,
    [scheduleId],
  )
  return result.rows
}

/**
 * @param {import('pg').Pool | import('pg').PoolClient} executor
 */
export async function selectExceptionForScheduleDate(executor, scheduleId, exceptionDate) {
  const result = await executor.query(
    `SELECT * FROM schedule_exceptions WHERE schedule_id = $1 AND exception_date = $2`,
    [scheduleId, exceptionDate],
  )
  return result.rows[0] ?? null
}

/**
 * @param {import('pg').PoolClient} client
 */
export async function computeZonedBounds(client, localDate, localStartTime, durationMinutes, timeZone) {
  const result = await client.query(
    `SELECT ($1::date + $2::time) AT TIME ZONE $3 AS starts_at,
            ($1::date + $2::time) AT TIME ZONE $3 + ($4::int * interval '1 minute') AS ends_at`,
    [localDate, localStartTime, timeZone, durationMinutes],
  )
  return {
    startsAt: result.rows[0]?.starts_at,
    endsAt: result.rows[0]?.ends_at,
  }
}

/**
 * @param {import('pg').PoolClient} client
 */
export async function selectMaterializedOccurrence(client, scheduleId, occurrenceLocalDate) {
  const result = await client.query(
    `SELECT id, cancelled_at FROM classes WHERE schedule_id = $1 AND occurrence_local_date = $2 FOR UPDATE`,
    [scheduleId, occurrenceLocalDate],
  )
  return result.rows[0] ?? null
}

/**
 * @param {import('pg').PoolClient} client
 */
export async function insertMaterializedClass(client, row) {
  const result = await client.query(
    `INSERT INTO classes (
       title,
       coach_name,
       starts_at,
       ends_at,
       capacity,
       drop_in_capacity,
       drop_in_price_cents,
       schedule_id,
       occurrence_local_date
     )
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
     RETURNING *`,
    [
      row.title,
      row.coachName,
      row.startsAt,
      row.endsAt,
      row.capacity,
      row.dropInCapacity,
      row.dropInPriceCents,
      row.scheduleId,
      row.occurrenceLocalDate,
    ],
  )
  return result.rows[0]
}

/**
 * @param {import('pg').PoolClient} client
 */
/**
 * One-off session (not tied to a recurring template).
 * @param {import('pg').PoolClient} client
 */
export async function insertOneOffClass(client, row) {
  const result = await client.query(
    `INSERT INTO classes (
       title,
       coach_name,
       starts_at,
       ends_at,
       capacity,
       drop_in_capacity,
       drop_in_price_cents
     )
     VALUES ($1,$2,$3,$4,$5,$6,$7)
     RETURNING *`,
    [
      row.title,
      row.coachName ?? null,
      row.startsAt,
      row.endsAt,
      row.capacity,
      row.dropInCapacity ?? 0,
      row.dropInPriceCents ?? 0,
    ],
  )
  return result.rows[0]
}

export async function updateMaterializedClass(client, classId, row) {
  const result = await client.query(
    `UPDATE classes
        SET title = $2,
            coach_name = $3,
            starts_at = $4,
            ends_at = $5,
            capacity = $6,
            drop_in_capacity = $7,
            drop_in_price_cents = $8,
            cancelled_at = $9,
            updated_at = now()
      WHERE id = $1
      RETURNING *`,
    [
      classId,
      row.title,
      row.coachName,
      row.startsAt,
      row.endsAt,
      row.capacity,
      row.dropInCapacity,
      row.dropInPriceCents,
      row.cancelledAt,
    ],
  )
  return result.rows[0] ?? null
}

import { pool } from '../config/database.js'
import { assertUserHasCoachRole } from '../services/coach/coachAssertions.js'
import { coachRecordAttendanceOutcome, listCoachDailyClassesWithOccupancy } from '../services/attendance/attendanceCoachService.js'
import { selectClassRosterWithMembers } from '../services/coach/coachRosterRepository.js'
import { assertUuid } from '../validators/requestValidators.js'
import { assertLocalCalendarDateYYYYMMDD } from '../validators/coachValidators.js'
import { ATTENDANCE_VERDICT } from '../services/attendance/attendanceConstants.js'

function mapAttendanceLog(row) {
  return {
    id: row.id,
    bookingId: row.booking_id,
    classId: row.class_id,
    memberUserId: row.member_user_id,
    coachUserId: row.coach_user_id,
    verdict: row.verdict,
    bookingStatusBefore: row.booking_status_before,
    bookingStatusAfter: row.booking_status_after,
    creditConsumedOnMark: row.credit_consumed_on_mark,
    affectedCreditId: row.affected_credit_id,
    recordedAt: row.recorded_at,
  }
}

/** GET /coach/day?localDate=YYYY-MM-DD */
export async function getCoachDaySchedule(req, res, next) {
  try {
    const rawDate = typeof req.query?.localDate === 'string' ? req.query.localDate : ''
    assertLocalCalendarDateYYYYMMDD(rawDate, 'localDate')

    const coachUserId = req.user?.userId
    if (!coachUserId) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required.' } })
    }

    await assertUserHasCoachRole(pool, coachUserId)

    const result = await listCoachDailyClassesWithOccupancy({
      pool,
      localIsoDate: rawDate,
    })

    const classes = result.classes.map((c) => ({
      id: c.id,
      title: c.title,
      coachName: c.coach_name,
      startsAt: c.starts_at,
      endsAt: c.ends_at,
      capacity: c.capacity,
      spotsTaken: c.spots_taken,
      cancelledAt: c.cancelled_at,
    }))
    return res.status(200).json({ calendarTimezone: result.calendarTimezone, localDate: rawDate, classes })
  } catch (err) {
    return next(err)
  }
}

/** GET /coach/classes/:classId/roster */
export async function getClassRoster(req, res, next) {
  try {
    const { classId } = req.params
    assertUuid(classId, 'classId')

    const coachUserId = req.user?.userId
    if (!coachUserId) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required.' } })
    }

    await assertUserHasCoachRole(pool, coachUserId)

    const rows = await selectClassRosterWithMembers(pool, classId)
    const roster = rows.map((r) => ({
      bookingId: r.booking_id,
      bookingSource: r.booking_source,
      memberUserId: r.member_user_id,
      memberEmail: r.member_email ?? r.guest_email,
      memberFullName: r.member_full_name ?? r.guest_full_name,
      guestPhone: r.guest_phone,
      bookingStatus: r.booking_status,
      chargedCreditId: r.charged_credit_id,
      outcomeType: r.outcome_type,
      outcomeRecordedAt: r.outcome_recorded_at,
    }))
    return res.status(200).json({ roster })
  } catch (err) {
    return next(err)
  }
}

/** POST /coach/classes/:classId/attendance — body { bookingId, verdict } */
export async function postAttendanceMark(req, res, next) {
  try {
    const { classId } = req.params
    assertUuid(classId, 'classId')

    const bookingId = typeof req.body?.bookingId === 'string' ? req.body.bookingId : ''
    assertUuid(bookingId, 'bookingId')

    const verdictRaw =
      typeof req.body?.verdict === 'string' ? req.body.verdict.trim().toLowerCase() : ''
    if (verdictRaw !== ATTENDANCE_VERDICT.PRESENT && verdictRaw !== ATTENDANCE_VERDICT.NO_SHOW) {
      return res.status(400).json({
        error: { code: 'INVALID_VERDICT', message: 'verdict must be "present" or "no_show".' },
      })
    }

    const coachUserId = req.user?.userId
    if (!coachUserId) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required.' } })
    }

    const out = await coachRecordAttendanceOutcome({
      pool,
      coachUserId,
      classId,
      bookingId,
      verdict: verdictRaw,
    })

    const b = out.booking
    return res.status(200).json({
      booking: b
        ? {
            id: b.id,
            userId: b.user_id,
            classId: b.class_id,
            status: b.status,
            chargedCreditId: b.charged_credit_id,
            creditReturnedAt: b.credit_returned_at,
            outcomeType: b.outcome_type,
            outcomeRecordedAt: b.outcome_recorded_at,
            outcomeAffectedCreditId: b.outcome_affected_credit_id,
            updatedAt: b.updated_at,
          }
        : null,
      attendanceLog: mapAttendanceLog(out.attendanceLog),
    })
  } catch (err) {
    return next(err)
  }
}

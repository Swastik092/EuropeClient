import { bookingCreateTableSQL } from './Booking.js'
import { attendanceLogCreateTableSQL } from './AttendanceLog.js'
import { bookingPolicyCreateTableSQL } from './BookingPolicy.js'
import { classWaitlistCreateTableSQL } from './ClassWaitlist.js'
import {
  classScheduleCreateTableSQL,
  gymClosureCreateTableSQL,
  scheduleExceptionCreateTableSQL,
} from './ClassSchedule.js'
import { classCreateTableSQL } from './Class.js'
import { creditPackageCreateTableSQL } from './CreditPackage.js'
import { creditCreateTableSQL } from './Credit.js'
import { creditIndexesSQL } from './creditIndexes.js'
import { creditLedgerCreateTableSQL } from './CreditLedger.js'
import { paymentCreateTableSQL } from './Payment.js'
import { planCreateTableSQL } from './Plan.js'
import { userCreateTableSQL } from './User.js'
import { userPlanCreateTableSQL } from './UserPlan.js'

/**
 * Ordered DDL for all domain tables (schema only; run manually or via migration tool).
 */
export const orderedSchemaSQL = [
  userCreateTableSQL,
  planCreateTableSQL,
  classScheduleCreateTableSQL,
  gymClosureCreateTableSQL,
  scheduleExceptionCreateTableSQL,
  classCreateTableSQL,
  creditPackageCreateTableSQL,
  creditCreateTableSQL,
  userPlanCreateTableSQL,
  paymentCreateTableSQL,
  bookingCreateTableSQL,
  attendanceLogCreateTableSQL,
  bookingPolicyCreateTableSQL,
  classWaitlistCreateTableSQL,
  creditLedgerCreateTableSQL,
  creditIndexesSQL,
].join('\n')

export {
  userCreateTableSQL,
  planCreateTableSQL,
  classScheduleCreateTableSQL,
  gymClosureCreateTableSQL,
  scheduleExceptionCreateTableSQL,
  classCreateTableSQL,
  creditPackageCreateTableSQL,
  creditCreateTableSQL,
  userPlanCreateTableSQL,
  paymentCreateTableSQL,
  bookingCreateTableSQL,
  attendanceLogCreateTableSQL,
  bookingPolicyCreateTableSQL,
  classWaitlistCreateTableSQL,
  creditLedgerCreateTableSQL,
  creditIndexesSQL,
}
export { USER_TABLE } from './User.js'
export { PLAN_TABLE } from './Plan.js'
export { CLASS_TABLE } from './Class.js'
export { CLASS_SCHEDULE_TABLE } from './ClassSchedule.js'
export { CREDIT_TABLE } from './Credit.js'
export { CREDIT_PACKAGE_TABLE } from './CreditPackage.js'
export { USER_PLAN_TABLE } from './UserPlan.js'
export { PAYMENT_TABLE } from './Payment.js'
export { BOOKING_TABLE } from './Booking.js'
export { ATTENDANCE_LOG_TABLE } from './AttendanceLog.js'
export { BOOKING_POLICY_TABLE } from './BookingPolicy.js'
export { CLASS_WAITLIST_TABLE } from './ClassWaitlist.js'
export { CREDIT_LEDGER_TABLE } from './CreditLedger.js'

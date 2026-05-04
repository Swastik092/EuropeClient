/**
 * Waiting list behaviour (reads env inside getters so tests can preload dotenv once).
 */

function parseAssignmentMode(raw) {
  const v = (raw ?? 'confirmation').toString().trim().toLowerCase()
  if (v === 'auto' || v === 'automatic') return 'auto'
  if (v === 'confirmation' || v === 'manual') return 'confirmation'
  console.warn(`Invalid WAITLIST_ASSIGNMENT_MODE "${raw}" — falling back to "confirmation".`)
  return 'confirmation'
}

function parseConfirmationTimeoutSeconds(raw) {
  const n = Number.parseInt(raw ?? '600', 10)
  if (!Number.isFinite(n) || n < 60 || n > 86400) {
    console.warn(`Invalid WAITLIST_CONFIRMATION_TIMEOUT_SECONDS "${raw}" — using 600 seconds.`)
    return 600
  }
  return n
}

export function getWaitlistAssignmentMode() {
  return parseAssignmentMode(process.env.WAITLIST_ASSIGNMENT_MODE ?? 'confirmation')
}

export function getWaitlistConfirmationTimeoutSeconds() {
  return parseConfirmationTimeoutSeconds(process.env.WAITLIST_CONFIRMATION_TIMEOUT_SECONDS)
}

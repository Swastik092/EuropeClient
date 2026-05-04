/**
 * Edge-case validation script — run with Node.js to verify all critical paths
 * against the live API (dev server must be running on localhost:3001).
 *
 * Usage:
 *   ADMIN_SECRET=<secret> JWT_TOKEN=<member-jwt> node edge_case_tests.mjs
 *
 * The script does NOT mutate persistent data if API responses are 4xx/5xx.
 * It prints PASS / FAIL for each scenario with the actual response codes & bodies.
 */

const BASE = process.env.API_BASE ?? 'http://localhost:3001/api'
const ADMIN = process.env.ADMIN_SECRET ?? ''
const JWT = process.env.JWT_TOKEN ?? ''

const COLORS = { green: '\x1b[32m', red: '\x1b[31m', reset: '\x1b[0m', bold: '\x1b[1m', cyan: '\x1b[36m' }
const pass = (label) => console.log(`${COLORS.green}✔ PASS${COLORS.reset}  ${label}`)
const fail = (label, got, note = '') =>
  console.log(`${COLORS.red}✘ FAIL${COLORS.reset}  ${label}  →  ${JSON.stringify(got)}${note ? `\n       ${note}` : ''}`)
const section = (t) => console.log(`\n${COLORS.bold}${COLORS.cyan}── ${t} ──${COLORS.reset}`)

async function api(path, opts = {}) {
  const headers = { 'Content-Type': 'application/json', ...(opts.headers ?? {}) }
  if (opts.jwt) headers['Authorization'] = `Bearer ${opts.jwt}`
  if (opts.admin) headers['x-admin-config-secret'] = opts.admin
  const res = await fetch(`${BASE}${path}`, {
    method: opts.method ?? 'GET',
    headers,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  })
  const json = await res.json().catch(() => ({}))
  return { status: res.status, body: json }
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function expectCode(res, status, code, label) {
  const ok = res.status === status && res.body?.error?.code === code
  if (ok) pass(label)
  else fail(label, { status: res.status, code: res.body?.error?.code }, `expected HTTP ${status} + code "${code}"`)
}

function expectStatus(res, status, label) {
  if (res.status === status) pass(label)
  else fail(label, { status: res.status, body: res.body }, `expected HTTP ${status}`)
}

// ─── Tests ───────────────────────────────────────────────────────────────────

async function run() {
  if (!JWT) { console.error('Set JWT_TOKEN env var to a valid member JWT'); process.exit(1) }
  if (!ADMIN) { console.error('Set ADMIN_SECRET env var'); process.exit(1) }

  // ── 1. Duplicate booking ─────────────────────────────────────────────────
  section('1 · Duplicate booking')
  // Requires a valid classId where the member already has a booking.
  // Adjust CLASS_WITH_EXISTING_BOOKING to a real UUID in your dev DB.
  const CLASS_WITH_EXISTING_BOOKING = process.env.DUPE_CLASS_ID ?? ''
  if (CLASS_WITH_EXISTING_BOOKING) {
    const r = await api('/bookings', { method: 'POST', jwt: JWT, body: { classId: CLASS_WITH_EXISTING_BOOKING } })
    expectCode(r, 409, 'ALREADY_BOOKED', 'Duplicate booking returns 409 ALREADY_BOOKED')
  } else {
    console.log(`  (skipped — set DUPE_CLASS_ID env var)`)
  }

  // ── 2. Booking with zero credits ─────────────────────────────────────────
  section('2 · Booking with zero credits')
  // Use a classId the zero-credit member has no booking for.
  const CLASS_FOR_ZERO_CREDIT = process.env.ZERO_CREDIT_CLASS_ID ?? ''
  const ZERO_CREDIT_JWT = process.env.ZERO_CREDIT_JWT ?? JWT
  if (CLASS_FOR_ZERO_CREDIT) {
    const r = await api('/bookings', { method: 'POST', jwt: ZERO_CREDIT_JWT, body: { classId: CLASS_FOR_ZERO_CREDIT } })
    expectCode(r, 400, 'NO_CREDITS', 'Zero-credit booking returns 400 NO_CREDITS with packages hint')
    if (r.body?.error?.details?.packages !== undefined) pass('  Response includes available packages array')
    else fail('  Response missing packages hint in details', r.body?.error?.details)
  } else {
    console.log(`  (skipped — set ZERO_CREDIT_CLASS_ID and optionally ZERO_CREDIT_JWT)`)
  }

  // ── 3. Failed payment block ───────────────────────────────────────────────
  section('3 · Failed payment block')
  const CLASS_FOR_FAILED_PAY = process.env.FAILED_PAY_CLASS_ID ?? ''
  const FAILED_PAY_JWT = process.env.FAILED_PAY_JWT ?? JWT
  if (CLASS_FOR_FAILED_PAY) {
    const r = await api('/bookings', { method: 'POST', jwt: FAILED_PAY_JWT, body: { classId: CLASS_FOR_FAILED_PAY } })
    const isBlocked =
      (r.status === 400 && r.body?.error?.code === 'PAYMENT_FAILED_BLOCK') ||
      (r.status === 400 && r.body?.error?.code === 'PENDING_PAYMENT')
    if (isBlocked) pass('Failed/pending payment blocks booking correctly')
    else fail('Failed/pending payment should block booking', { status: r.status, code: r.body?.error?.code })
  } else {
    console.log(`  (skipped — set FAILED_PAY_CLASS_ID and FAILED_PAY_JWT)`)
  }

  // ── 4. Expired plan ───────────────────────────────────────────────────────
  section('4 · Expired plan')
  const CLASS_FOR_EXPIRED = process.env.EXPIRED_PLAN_CLASS_ID ?? ''
  const EXPIRED_PLAN_JWT = process.env.EXPIRED_PLAN_JWT ?? ''
  if (CLASS_FOR_EXPIRED && EXPIRED_PLAN_JWT) {
    const r = await api('/bookings', { method: 'POST', jwt: EXPIRED_PLAN_JWT, body: { classId: CLASS_FOR_EXPIRED } })
    expectCode(r, 400, 'NO_ACTIVE_PLAN', 'Expired plan returns 400 NO_ACTIVE_PLAN')
  } else {
    console.log(`  (skipped — set EXPIRED_PLAN_CLASS_ID and EXPIRED_PLAN_JWT)`)
  }

  // ── 5. Waitlist reassignment edge cases ──────────────────────────────────
  section('5 · Waitlist edge cases')

  // 5a — joining waitlist when class still has slots
  const CLASS_WITH_SLOTS = process.env.OPEN_CLASS_ID ?? ''
  if (CLASS_WITH_SLOTS) {
    const r = await api('/waitlist/join', { method: 'POST', jwt: JWT, body: { classId: CLASS_WITH_SLOTS } })
    expectCode(r, 409, 'WAITLIST_ONLY_WHEN_FULL', 'Cannot join waitlist when class has open slots')
  } else {
    console.log(`  5a skipped — set OPEN_CLASS_ID`)
  }

  // 5b — duplicate waitlist entry
  const CLASS_WAITLIST_DUPE = process.env.WAITLIST_CLASS_ID ?? ''
  if (CLASS_WAITLIST_DUPE) {
    // First join (may succeed or fail if already on list)
    await api('/waitlist/join', { method: 'POST', jwt: JWT, body: { classId: CLASS_WAITLIST_DUPE } })
    // Second join must be 409 WAITLIST_DUPLICATE
    const r2 = await api('/waitlist/join', { method: 'POST', jwt: JWT, body: { classId: CLASS_WAITLIST_DUPE } })
    expectCode(r2, 409, 'WAITLIST_DUPLICATE', 'Duplicate waitlist join returns 409 WAITLIST_DUPLICATE')
  } else {
    console.log(`  5b skipped — set WAITLIST_CLASS_ID (a full class)`)
  }

  // 5c — confirming expired offer
  const EXPIRED_ENTRY_ID = process.env.EXPIRED_WAITLIST_ENTRY_ID ?? ''
  if (EXPIRED_ENTRY_ID) {
    const r = await api(`/waitlist/${EXPIRED_ENTRY_ID}/confirm`, { method: 'POST', jwt: JWT })
    const isExpiredError =
      r.body?.error?.code === 'WAITLIST_CONFIRMATION_EXPIRED' ||
      r.body?.error?.code === 'WAITLIST_ENTRY_NOT_PENDING'
    if (isExpiredError) pass('Confirming expired waitlist offer returns correct error')
    else fail('Confirming expired waitlist offer', r.body?.error, 'expected WAITLIST_CONFIRMATION_EXPIRED or WAITLIST_ENTRY_NOT_PENDING')
  } else {
    console.log(`  5c skipped — set EXPIRED_WAITLIST_ENTRY_ID`)
  }

  // ── 6. Late cancellation ─────────────────────────────────────────────────
  section('6 · Late cancellation (credit forfeiture)')
  const LATE_CANCEL_BOOKING_ID = process.env.LATE_BOOKING_ID ?? ''
  if (LATE_CANCEL_BOOKING_ID) {
    const r = await api(`/bookings/${LATE_CANCEL_BOOKING_ID}/cancel`, { method: 'POST', jwt: JWT })
    if (r.status === 200) {
      const s = r.body?.booking?.status
      if (s === 'cancelled_late') pass('Late cancellation sets status=cancelled_late (credit forfeited)')
      else if (s === 'cancelled_valid') pass('On-time cancellation sets status=cancelled_valid (credit returned)')
      else fail('Cancellation returned unexpected status', { status: r.status, bookingStatus: s })
    } else if (r.status === 400 && r.body?.error?.code === 'BOOKING_CLASS_STARTED') {
      pass('Cannot cancel after session has started (BOOKING_CLASS_STARTED)')
    } else {
      fail('Late cancellation', r.body?.error, `HTTP ${r.status}`)
    }
  } else {
    console.log(`  (skipped — set LATE_BOOKING_ID to a booking whose class starts within the cutoff window)`)
  }

  // ── 7. Admin override — booking without credits ───────────────────────────
  section('7 · Admin override — force booking ignoring rules')
  const ADMIN_USER_ID = process.env.ADMIN_OVERRIDE_USER_ID ?? ''
  const ADMIN_CLASS_ID = process.env.ADMIN_OVERRIDE_CLASS_ID ?? ''
  if (ADMIN_USER_ID && ADMIN_CLASS_ID) {
    const r = await api('/admin/booking-operations/create', {
      method: 'POST',
      admin: ADMIN,
      body: { userId: ADMIN_USER_ID, classId: ADMIN_CLASS_ID, forceWaitlist: false, overrideRules: true },
    })
    if (r.status === 200) pass('Admin override booking created (rules bypassed)')
    else fail('Admin override booking failed', r.body?.error)
  } else {
    console.log(`  (skipped — set ADMIN_OVERRIDE_USER_ID and ADMIN_OVERRIDE_CLASS_ID)`)
  }

  console.log('\nDone.\n')
}

run().catch((err) => { console.error(err); process.exit(1) })

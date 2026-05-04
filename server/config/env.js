/**
 * Central environment values (no I/O, no business logic).
 */
export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT) || 3000,
  databaseUrl: process.env.DATABASE_URL ?? '',
  /** When "true", use SSL for pg.Pool (typical for hosted Postgres). */
  databaseSsl: process.env.DATABASE_SSL === 'true',
  mailFrom: process.env.MAIL_FROM ?? 'no-reply@halterofiliabarcelona.com',
  mailHost: process.env.MAIL_HOST ?? '',
  mailPort: Number(process.env.MAIL_PORT) || 587,
  mailSecure: process.env.MAIL_SECURE === 'true',
  mailUser: process.env.MAIL_USER ?? '',
  mailPass: process.env.MAIL_PASS ?? '',
  /** Payment provider webhook verification (shared secret in body or header — see webhook controller). */
  paymentWebhookSecret: process.env.PAYMENT_WEBHOOK_SECRET ?? '',
  jwtSecret: process.env.JWT_SECRET ?? '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  /** Optional: protect POST /internal/waitlist/sweep-all */
  waitlistSweepSecret: process.env.WAITLIST_SWEEP_SECRET ?? '',
  /** Optional: PATCH /api/admin/booking-policy (`x-admin-config-secret`). */
  adminConfigSecret: process.env.ADMIN_CONFIG_SECRET ?? '',
  /** POST /internal/bookings/auto-no-show (`x-auto-booking-jobs-secret`). */
  autoBookingJobsSecret: process.env.AUTO_BOOKING_JOBS_SECRET ?? '',
  /** Minutes after class ends before no-show automation runs default 30. */
  autoNoShowGraceMinutes: (() => {
    const raw = Number.parseInt(process.env.AUTO_NO_SHOW_GRACE_MINUTES ?? '30', 10)
    if (!Number.isFinite(raw) || raw < 0) return 30
    return Math.min(1440, raw)
  })(),
  /** Stripe secret for drop-in Checkout (optional until configured). */
  stripeSecretKey: process.env.STRIPE_SECRET_KEY ?? '',
  /** Stripe webhook signing secret (`whsec_...`). */
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? '',
  /** Public site origin for Checkout success/cancel URLs (e.g. http://localhost:5173). */
  publicSiteUrl: (process.env.PUBLIC_SITE_URL ?? 'http://localhost:5173').replace(/\/$/, ''),
  /** Days ahead to materialize recurring class occurrences (default 56 ≈ 8 weeks). */
  scheduleHorizonDays: (() => {
    const raw = Number.parseInt(process.env.SCHEDULE_HORIZON_DAYS ?? '56', 10)
    if (!Number.isFinite(raw) || raw < 7) return 56
    return Math.min(730, raw)
  })(),
}

import { useCallback, useEffect, useState } from 'react'
import Button from '../components/Button'
import Card from '../components/Card'
import Container from '../layouts/Container'
import {
  ApiClientError,
  fetchCreditPackages,
  fetchMyBookings,
  fetchMyCreditSummary,
  purchaseCreditPackage,
} from '../lib/api'
import { parseError, friendlyError, CREDIT_CODES, PAYMENT_BLOCK_CODES } from '../lib/errorUtils'

function formatSessionRange(startsAt, endsAt) {
  if (!startsAt) return ''
  const s = new Date(startsAt)
  const e = endsAt ? new Date(endsAt) : null
  const dtf = new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
  const t1 = dtf.format(s)
  if (!e || Number.isNaN(e.getTime())) return t1
  const timeOnly = new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  })
  return `${t1} – ${timeOnly.format(e)}`
}

function formatMoneyEurFromCents(cents) {
  const n = Number(cents)
  if (!Number.isFinite(n)) return '—'
  return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'EUR' }).format(n / 100)
}

function formatExpiry(iso) {
  if (!iso) return 'No expiry'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(d)
}

const sidebarItems = [
  'Dashboard',
  'My Plan',
  'Sessions',
  'Bookings',
  'History',
]

const activePlan = {
  name: 'Elite Strength Plan',
  startDate: '01 May 2026',
  renewalDate: '01 Jun 2026',
  status: 'Active',
}

const bookingHistory = [
  { id: 1, className: 'Snatch Mobility', date: '28 Apr 2026', status: 'Completed' },
  { id: 2, className: 'Barbell Conditioning', date: '25 Apr 2026', status: 'Completed' },
  { id: 3, className: 'Technique Clinic', date: '21 Apr 2026', status: 'Completed' },
]

function MemberDashboard() {
  const [summary, setSummary] = useState(null)
  const [packages, setPackages] = useState([])
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [purchasingId, setPurchasingId] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [sumRes, pkgRes, bookRes] = await Promise.all([
        fetchMyCreditSummary(),
        fetchCreditPackages(),
        fetchMyBookings(),
      ])
      setSummary(sumRes.summary ?? null)
      setPackages(Array.isArray(pkgRes.packages) ? pkgRes.packages : [])
      setBookings(Array.isArray(bookRes.bookings) ? bookRes.bookings : [])
    } catch (err) {
      console.error('Failed to load dashboard data:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const handlePurchase = async (packageId) => {
    setPurchasingId(packageId)
    setError(null)
    try {
      await purchaseCreditPackage({ packageId })
      await load()
    } catch (err) {
      setError(err)
    } finally {
      setPurchasingId(null)
    }
  }

  const membershipTotal = summary?.membership?.totalSessions ?? 0
  const packTotal = summary?.extraPackages?.totalSessions ?? 0
  const otherTotal = summary?.other?.totalSessions ?? 0
  const combined = summary?.combinedSpendable ?? 0

  const upcomingBookings = bookings.filter((b) => {
    if (!b.classStartsAt) return true
    return new Date(b.classStartsAt).getTime() >= Date.now() - 60_000
  })

  return (
    <section className="min-h-screen bg-brand-primary text-white">
      <Container className="py-8">
        <div className="grid gap-6 lg:grid-cols-[250px_1fr]">
          <aside className="rounded-gym border border-white/10 bg-zinc-950 p-5">
            <p className="text-xs font-semibold uppercase tracking-strong text-brand-accent">
              Halterofilia Barcelona
            </p>
            <h2 className="mt-3 text-xl">Member Area</h2>
            <nav className="mt-6 space-y-2">
              {sidebarItems.map((item, index) => (
                <button
                  key={item}
                  type="button"
                  className={`w-full rounded-md border px-3 py-2 text-left text-xs font-semibold uppercase tracking-strong transition ${
                    index === 0
                      ? 'border-brand-accent bg-brand-accent text-black'
                      : 'border-white/15 text-white/85 hover:border-brand-accent hover:text-brand-accent'
                  }`}
                >
                  {item}
                </button>
              ))}
            </nav>
          </aside>

          <div className="space-y-6">
            <header className="rounded-gym border border-white/10 bg-zinc-950 px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-strong text-brand-accent">
                    Welcome back
                  </p>
                  <h1 className="mt-1 text-2xl">Member Dashboard</h1>
                </div>
                <div className="rounded-full border border-brand-accent bg-brand-accent px-4 py-2 text-xs font-bold uppercase tracking-strong text-black">
                  Premium Member
                </div>
              </div>
            </header>

            {error ? (() => {
              const { code } = parseError(error)
              return (
                <div className="rounded-gym border border-red-400/40 bg-red-950/50 px-4 py-3 text-sm text-red-100">
                  <p className="font-semibold">{friendlyError(error)}</p>
                  {CREDIT_CODES.has(code) ? (
                    <p className="mt-1 text-xs opacity-80">Scroll down to purchase a new session pack.</p>
                  ) : null}
                  {PAYMENT_BLOCK_CODES.has(code) ? (
                    <p className="mt-1 text-xs opacity-80">Please check your payment methods or contact the gym.</p>
                  ) : null}
                </div>
              )
            })() : null}

            {loading ? (
              <p className="text-sm text-white/60">Loading your account…</p>
            ) : null}

            <div className="grid gap-4 md:grid-cols-2">
              <Card className="border-white/10 bg-zinc-950 text-white">
                <p className="text-xs font-semibold uppercase tracking-strong text-brand-accent">
                  Active Plan
                </p>
                <h3 className="mt-3 text-xl">{activePlan.name}</h3>
                <div className="mt-4 space-y-1 text-sm text-white/80">
                  <p>Start: {activePlan.startDate}</p>
                  <p>Renewal: {activePlan.renewalDate}</p>
                  <p>Status: {activePlan.status}</p>
                </div>
              </Card>

              <Card className="border-white/10 bg-zinc-950 text-white">
                <p className="text-xs font-semibold uppercase tracking-strong text-brand-accent">
                  Session credits
                </p>
                <h3 className="mt-3 text-4xl tabular-nums">{combined}</h3>
                <p className="mt-1 text-sm text-white/80">Total bookable sessions available now</p>
                <ul className="mt-4 space-y-2 text-sm text-white/85">
                  <li className="flex justify-between gap-3 border-b border-white/10 pb-2">
                    <span>Membership (plan) wallets</span>
                    <span className="font-semibold tabular-nums text-brand-accent">{membershipTotal}</span>
                  </li>
                  <li className="flex justify-between gap-3 border-b border-white/10 pb-2">
                    <span>Extra packs purchased</span>
                    <span className="font-semibold tabular-nums text-brand-accent">{packTotal}</span>
                  </li>
                  {otherTotal > 0 ? (
                    <li className="flex justify-between gap-3 pb-1">
                      <span>Other / legacy</span>
                      <span className="font-semibold tabular-nums text-brand-accent">{otherTotal}</span>
                    </li>
                  ) : null}
                </ul>
              </Card>
            </div>

            {!loading && summary ? (
              <Card className="border-white/10 bg-zinc-950 text-white">
                <p className="text-xs font-semibold uppercase tracking-strong text-brand-accent">
                  Credit wallets (detail)
                </p>
                <p className="mt-2 text-xs text-white/55">
                  Package credits expire on the date shown. Membership rows follow your plan rules.
                </p>
                <ul className="mt-4 space-y-2 text-xs">
                  {[
                    ...(summary.membership?.wallets ?? []),
                    ...(summary.extraPackages?.wallets ?? []),
                    ...(summary.other?.wallets ?? []),
                  ].length === 0 ? (
                    <li className="text-white/55">No active session rows — purchase a pack below or renew your plan.</li>
                  ) : (
                    [
                      ...(summary.membership?.wallets ?? []),
                      ...(summary.extraPackages?.wallets ?? []),
                      ...(summary.other?.wallets ?? []),
                    ].map(
                      (w) => (
                        <li
                          key={w.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-white/10 bg-black/30 px-3 py-2"
                        >
                          <span>
                            {w.packageId != null ? (
                              <span className="text-brand-accent">Pack · {w.packageName ?? 'Session pack'}</span>
                            ) : (
                              <span>Plan · {w.planName ?? 'Membership'}</span>
                            )}
                          </span>
                          <span className="tabular-nums font-semibold">{w.sessionsRemaining} left</span>
                          <span className="w-full text-[10px] text-white/50 sm:w-auto">
                            {w.packageId != null ? `Expires ${formatExpiry(w.expiresAt)}` : 'Plan wallet'}
                          </span>
                        </li>
                      )
                    )
                  )}
                </ul>
              </Card>
            ) : null}

            <Card className="border-white/10 bg-zinc-950 text-white">
              <p className="text-xs font-semibold uppercase tracking-strong text-brand-accent">
                Buy session packs
              </p>
              <p className="mt-2 text-xs text-white/55">
                Credits are added instantly. Pack sessions expire after the validity period from purchase.
              </p>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {packages.length === 0 ? (
                  <li className="text-sm text-white/55">No packs are available right now.</li>
                ) : (
                  packages.map((pkg) => (
                    <li
                      key={pkg.id}
                      className="flex flex-col rounded-md border border-white/10 bg-black/30 p-4"
                    >
                      <p className="text-sm font-semibold">{pkg.name}</p>
                      {pkg.description ? (
                        <p className="mt-1 text-xs text-white/60">{pkg.description}</p>
                      ) : null}
                      <p className="mt-2 text-xs text-white/70">
                        {pkg.sessionsIncluded} sessions · valid {pkg.validityDays} days
                      </p>
                      <p className="mt-1 text-sm font-bold text-brand-accent">
                        {formatMoneyEurFromCents(pkg.priceCents)}
                      </p>
                      <Button
                        type="button"
                        variant="accent"
                        className="mt-3 w-full py-2 text-[11px]"
                        disabled={Boolean(purchasingId)}
                        aria-busy={purchasingId === pkg.id}
                        onClick={() => handlePurchase(pkg.id)}
                      >
                        {purchasingId === pkg.id ? 'Purchasing…' : 'Purchase'}
                      </Button>
                    </li>
                  ))
                )}
              </ul>
            </Card>

            <div className="grid gap-4 xl:grid-cols-2">
              <Card className="border-white/10 bg-zinc-950 text-white">
                <p className="text-xs font-semibold uppercase tracking-strong text-brand-accent">
                  Upcoming Bookings
                </p>
                <ul className="mt-4 space-y-3">
                  {upcomingBookings.length === 0 ? (
                    <li className="text-sm text-white/55">No upcoming bookings.</li>
                  ) : (
                    upcomingBookings.map((booking) => (
                      <li key={booking.id} className="rounded-md border border-white/10 bg-black/30 p-3">
                        <p className="text-sm font-semibold">{booking.classTitle}</p>
                        {booking.classCoachName ? (
                          <p className="text-xs text-white/70">{booking.classCoachName}</p>
                        ) : null}
                        <p className="mt-1 text-xs font-medium text-brand-accent">
                          {formatSessionRange(booking.classStartsAt, booking.classEndsAt)}
                        </p>
                      </li>
                    ))
                  )}
                </ul>
              </Card>

              <Card className="border-white/10 bg-zinc-950 text-white">
                <p className="text-xs font-semibold uppercase tracking-strong text-brand-accent">
                  Booking History
                </p>
                <ul className="mt-4 space-y-3">
                  {bookingHistory.map((booking) => (
                    <li key={booking.id} className="rounded-md border border-white/10 bg-black/30 p-3">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm font-semibold">{booking.className}</p>
                        <span className="rounded-full border border-brand-accent/70 px-2 py-1 text-[10px] font-semibold uppercase tracking-strong text-brand-accent">
                          {booking.status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-white/70">{booking.date}</p>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}

export default MemberDashboard

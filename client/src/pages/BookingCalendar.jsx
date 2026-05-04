import { useCallback, useEffect, useMemo, useState } from 'react'
import Button from '../components/Button'
import Card from '../components/Card'
import Container from '../layouts/Container'
import {
  ApiClientError,
  cancelBooking,
  clearAccessToken,
  confirmWaitlistEntry,
  createBooking,
  declineWaitlistEntry,
  fetchMyBookings,
  fetchMyCreditSummary,
  fetchMyWaitlist,
  fetchUpcomingClasses,
  getAccessToken,
  joinWaitlist,
} from '../lib/api'
import { friendlyError, parseError } from '../lib/errorUtils'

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

function Banner({ kind, children }) {
  const cls =
    kind === 'error'
      ? 'border-red-400/35 bg-red-950/55 text-red-100'
      : kind === 'offer'
        ? 'border-brand-accent/50 bg-zinc-950 text-white'
        : 'border-brand-accent/40 bg-brand-accent/10 text-brand-background'
  return (
    <div className={`rounded-gym border px-4 py-3 text-sm ${cls}`}>{children}</div>
  )
}

function formatMoneyEurFromCents(cents) {
  const n = Number(cents)
  if (!Number.isFinite(n)) return '—'
  return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'EUR' }).format(n / 100)
}

/** @param {{ onLogout: () => void }} props */
function AuthHint({ onLogout }) {
  const loggedIn = Boolean(getAccessToken())
  return (
    <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-white/70">
      {loggedIn ? (
        <>
          <span>You are logged in.</span>
          <button
            type="button"
            onClick={onLogout}
            className="rounded-full border border-white/25 px-3 py-1 font-semibold uppercase tracking-wide text-white hover:border-brand-accent hover:text-brand-accent"
          >
            Sign out
          </button>
        </>
      ) : (
        <span>
          Sign in via <strong className="text-brand-accent">Login</strong> to book or join waiting lists.
        </span>
      )}
    </div>
  )
}

function BookingCalendar() {
  const [classes, setClasses] = useState([])
  const [bookings, setBookings] = useState([])
  const [waitlistEntries, setWaitlistEntries] = useState([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [busyWaitlistEntryId, setBusyWaitlistEntryId] = useState(null)
  const [busyBookingId, setBusyBookingId] = useState(null)
  const [banner, setBanner] = useState(null)
  const [creditSummary, setCreditSummary] = useState(null)
  /** When booking fails with NO_CREDITS, holds classId and catalog packages for buy-and-book. */
  const [creditShortage, setCreditShortage] = useState(null)

  const loggedIn = useMemo(() => Boolean(getAccessToken()), [loading])

  const loadAll = useCallback(async () => {
    const tokenPresent = Boolean(getAccessToken())
    setLoading(true)
    setBanner(null)
    try {
      const clsRes = tokenPresent ? await fetchUpcomingClasses() : { classes: [] }
      setClasses(Array.isArray(clsRes.classes) ? clsRes.classes : [])

      if (tokenPresent) {
        const [bRes, wRes, cRes] = await Promise.all([
          fetchMyBookings(),
          fetchMyWaitlist(),
          fetchMyCreditSummary(),
        ])
        setBookings(Array.isArray(bRes.bookings) ? bRes.bookings : [])
        setWaitlistEntries(Array.isArray(wRes.entries) ? wRes.entries : [])
        setCreditSummary(cRes.summary ?? null)
      } else {
        setBookings([])
        setWaitlistEntries([])
        setCreditSummary(null)
      }
    } catch (err) {
      setBanner({ kind: 'error', text: friendlyError(err) || 'Could not load schedule.' })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  const handleLogout = useCallback(() => {
    clearAccessToken()
    setClasses([])
    setBookings([])
    setWaitlistEntries([])
    setCreditSummary(null)
    setCreditShortage(null)
    loadAll()
  }, [loadAll])

  const guardLogin = () => {
    if (!getAccessToken()) {
      setBanner({ kind: 'error', text: 'Please sign in before booking.' })
      return false
    }
    return true
  }

  /** @param {string} classId */
  const handleBook = async (classId) => {
    if (!guardLogin()) return
    setBusyId(classId)
    setBanner(null)
    setCreditShortage(null)
    try {
      await createBooking({ classId })
      await loadAll()
      setBanner({ kind: 'ok', text: 'Booking confirmed. One credit was used.' })
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'CLASS_FULL') {
        setBanner({
          kind: 'error',
          text: 'This class is full. Join the waiting list instead.',
        })
      } else if (err instanceof ApiClientError && err.code === 'NO_CREDITS') {
        const pkgs =
          err.details &&
          typeof err.details === 'object' &&
          err.details !== null &&
          Array.isArray(err.details.packages)
            ? err.details.packages
            : []
        if (pkgs.length > 0) {
          setCreditShortage({ classId, packages: pkgs })
          setBanner({
            kind: 'offer',
            text: 'You need session credits to book. Pick a pack below to purchase and finish this booking in one step.',
          })
        } else {
          setBanner({
            kind: 'error',
            text: friendlyError(err),
          })
        }
      } else {
        setBanner({
          kind: 'error',
          text: friendlyError(err) || 'Booking failed.',
        })
      }
    } finally {
      setBusyId(null)
    }
  }

  /**
   * @param {string} classId
   * @param {string} purchasePackageId
   */
  const handleBuyPackAndBook = async (classId, purchasePackageId) => {
    if (!guardLogin()) return
    setBusyId(classId)
    setBanner(null)
    try {
      await createBooking({ classId, purchasePackageId })
      await loadAll()
      setCreditShortage(null)
      setBanner({
        kind: 'ok',
        text: 'Pack purchased and booking confirmed. Welcome to class!',
      })
    } catch (err) {
      setBanner({
        kind: 'error',
        text: friendlyError(err) || 'Could not complete purchase and booking.',
      })
    } finally {
      setBusyId(null)
    }
  }

  /** @param {string} classId */
  const handleJoinWaitlist = async (classId) => {
    if (!guardLogin()) return
    setBusyId(classId)
    setBanner(null)
    try {
      await joinWaitlist({ classId })
      await loadAll()
      setBanner({ kind: 'ok', text: 'Joined the waiting list (FIFO).' })
    } catch (err) {
      setBanner({
        kind: 'error',
        text: friendlyError(err) || 'Could not join waitlist.',
      })
    } finally {
      setBusyId(null)
    }
  }

  /** @param {string} bookingId */
  const handleCancel = async (bookingId) => {
    if (!guardLogin()) return
    setBusyBookingId(bookingId)
    setBanner(null)
    try {
      await cancelBooking({ bookingId })
      await loadAll()
      setBanner({
        kind: 'ok',
        text: 'Booking cancelled. Credit returned where policy allows.',
      })
    } catch (err) {
      setBanner({
        kind: 'error',
        text: friendlyError(err) || 'Could not cancel.',
      })
    } finally {
      setBusyBookingId(null)
    }
  }

  /** @param {string} entryId */
  const handleConfirmOffer = async (entryId) => {
    if (!guardLogin()) return
    setBusyWaitlistEntryId(entryId)
    setBanner(null)
    try {
      await confirmWaitlistEntry({ entryId })
      await loadAll()
      setBanner({ kind: 'ok', text: 'Confirmed — booking created.' })
    } catch (err) {
      setBanner({
        kind: 'error',
        text: friendlyError(err) || 'Confirmation failed.',
      })
    } finally {
      setBusyWaitlistEntryId(null)
    }
  }

  /** @param {string} entryId */
  const handleDeclineOffer = async (entryId) => {
    if (!guardLogin()) return
    setBusyWaitlistEntryId(entryId)
    setBanner(null)
    try {
      await declineWaitlistEntry({ entryId })
      await loadAll()
      setBanner({
        kind: 'ok',
        text: 'Declined — next person will be offered when the queue advances.',
      })
    } catch (err) {
      setBanner({
        kind: 'error',
        text: friendlyError(err) || 'Could not decline offer.',
      })
    } finally {
      setBusyWaitlistEntryId(null)
    }
  }

  const pendingOffers = waitlistEntries.filter((e) => e.awaitingConfirmation)
  const fifoEntries = waitlistEntries.filter((e) => !e.awaitingConfirmation && e.status === 'pending')
  const settledEntries = waitlistEntries.filter(
    (e) => e.status === 'accepted' || e.status === 'expired',
  )

  return (
    <section className="min-h-screen bg-brand-primary py-8 text-white">
      <Container>
        <header className="mb-8 text-center space-y-3">
          <p className="text-xs font-semibold uppercase tracking-strong text-brand-accent">
            Halterofilia Barcelona
          </p>
          <h1 className="mt-2 text-3xl sm:text-4xl">Classes &amp; waiting list</h1>
          <p className="text-sm text-white/65">
            Book when seats are available, or queue FIFO when full. Confirmation mode invites you before a
            seat is finalized.
          </p>
          <AuthHint onLogout={handleLogout} />
        </header>

        {banner ? <Banner kind={banner.kind}>{banner.text}</Banner> : null}

        {loggedIn && creditShortage && creditShortage.packages.length > 0 ? (
          <Card className="mt-4 border-brand-accent/40 bg-zinc-950 p-4">
            <p className="text-xs font-semibold uppercase tracking-strong text-brand-accent">
              Add credits &amp; continue booking
            </p>
            <p className="mt-2 text-xs text-white/65">
              We&apos;ll charge this pack and confirm your spot in one step (only when you currently have zero
              spendable sessions).
            </p>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {creditShortage.packages.map((pkg) => (
                <li
                  key={pkg.id}
                  className="rounded-md border border-white/15 bg-black/35 p-3 text-xs"
                >
                  <p className="font-semibold text-white">{pkg.name}</p>
                  <p className="mt-1 text-white/60">
                    {pkg.sessionsIncluded} sessions · {pkg.validityDays} days
                  </p>
                  <p className="mt-1 font-bold text-brand-accent">{formatMoneyEurFromCents(pkg.priceCents)}</p>
                  <Button
                    type="button"
                    variant="accent"
                    className="mt-2 w-full py-2 text-[10px]"
                    disabled={Boolean(busyId)}
                    aria-busy={busyId === creditShortage.classId}
                    onClick={() => handleBuyPackAndBook(creditShortage.classId, pkg.id)}
                  >
                    {busyId === creditShortage.classId ? 'Working…' : 'Buy & book'}
                  </Button>
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="mt-3 text-[11px] font-semibold uppercase tracking-wide text-white/50 underline decoration-white/30 hover:text-brand-accent"
              onClick={() => setCreditShortage(null)}
            >
              Dismiss
            </button>
          </Card>
        ) : null}

        {loading ? (
          <p className="mt-8 text-center text-sm text-white/60">Loading…</p>
        ) : loggedIn ? null : (
          <p className="mt-8 text-center text-xs text-white/50">
            Class list stays empty until login — authenticate to fetch live schedule from the API.
          </p>
        )}

        <div className="mt-8 grid gap-6 xl:grid-cols-[1fr_minmax(0,24rem)]">
          <Card className="border-white/10 bg-zinc-950 p-4 sm:p-6">
            <h2 className="text-xs font-semibold uppercase tracking-strong text-brand-accent">
              Upcoming classes
            </h2>
            <ul className="mt-4 space-y-3">
              {!loggedIn ? (
                <li className="text-sm text-white/60">
                  Authenticate via Login to load classes from Postgres.
                </li>
              ) : classes.length === 0 ? (
                <li className="text-sm text-white/60">No upcoming classes found.</li>
              ) : (
                classes.map((cls) => {
                  const full = cls.isFull
                  const range = formatSessionRange(cls.startsAt, cls.endsAt)

                  return (
                    <li
                      key={cls.id}
                      className="rounded-gym border border-white/10 bg-black/35 p-4"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <p className="text-sm font-semibold">{cls.title}</p>
                          {cls.coachName ? (
                            <p className="text-xs text-white/55">{cls.coachName}</p>
                          ) : null}
                          <p className="mt-1 text-[11px] font-medium uppercase tracking-wide text-brand-accent">
                            {range}
                          </p>
                          <p className="mt-2 text-[11px] text-white/50">
                            {full ? (
                              <>Full ({cls.capacity} spots)</>
                            ) : (
                              <>
                                <span className="text-brand-accent">{cls.spotsAvailable}</span> open of{' '}
                                {cls.capacity}
                              </>
                            )}
                          </p>
                        </div>

                        <div className="flex shrink-0 flex-col gap-2 sm:w-[9.5rem]">
                          {!full ? (
                            <Button
                              type="button"
                              variant="accent"
                              className="w-full py-2 text-[11px]"
                              disabled={Boolean(busyId)}
                              aria-busy={busyId === cls.id}
                              onClick={() => handleBook(cls.id)}
                            >
                              {busyId === cls.id ? 'Booking…' : 'Book'}
                            </Button>
                          ) : (
                            <>
                              <p className="text-center text-[10px] font-bold uppercase tracking-wide text-white/40">
                                Class full
                              </p>
                              <Button
                                type="button"
                                variant="secondary"
                                className="w-full border-white/25 py-2 text-[11px] text-white"
                                disabled={Boolean(busyId)}
                                aria-busy={busyId === cls.id}
                                onClick={() => handleJoinWaitlist(cls.id)}
                              >
                                {busyId === cls.id ? 'Joining…' : 'Join waitlist'}
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    </li>
                  )
                })
              )}
            </ul>
          </Card>

          <div className="space-y-6">
            {loggedIn && creditSummary ? (
              <Card className="border-white/10 bg-zinc-950 p-4">
                <h2 className="text-xs font-semibold uppercase tracking-strong text-brand-accent">
                  Your credits
                </h2>
                <p className="mt-2 text-2xl font-bold tabular-nums text-white">
                  {creditSummary.combinedSpendable ?? 0}
                  <span className="ml-2 text-xs font-normal text-white/55">sessions available</span>
                </p>
                <ul className="mt-3 space-y-1 text-[11px] text-white/70">
                  <li className="flex justify-between gap-2">
                    <span>Membership (plan)</span>
                    <span className="tabular-nums font-semibold text-brand-accent">
                      {creditSummary.membership?.totalSessions ?? 0}
                    </span>
                  </li>
                  <li className="flex justify-between gap-2">
                    <span>Extra packs</span>
                    <span className="tabular-nums font-semibold text-brand-accent">
                      {creditSummary.extraPackages?.totalSessions ?? 0}
                    </span>
                  </li>
                  {(creditSummary.other?.totalSessions ?? 0) > 0 ? (
                    <li className="flex justify-between gap-2">
                      <span>Other</span>
                      <span className="tabular-nums font-semibold text-brand-accent">
                        {creditSummary.other.totalSessions}
                      </span>
                    </li>
                  ) : null}
                </ul>
              </Card>
            ) : null}

            <Card className="border-white/10 bg-zinc-950 p-4">
              <h2 className="text-xs font-semibold uppercase tracking-strong text-brand-accent">
                My bookings
              </h2>
              {!loggedIn ? (
                <p className="mt-3 text-xs text-white/55">Sign in to see bookings.</p>
              ) : bookings.length === 0 ? (
                <p className="mt-3 text-xs text-white/55">No active bookings.</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {bookings.map((b) => (
                    <li
                      key={b.id}
                      className="rounded-md border border-white/10 bg-black/30 p-3 text-xs"
                    >
                      <p className="font-semibold">{b.classTitle}</p>
                      <p className="mt-0.5 text-white/55">
                        {formatSessionRange(b.classStartsAt, b.classEndsAt)}
                      </p>
                      <Button
                        type="button"
                        variant="secondary"
                        className="mt-2 w-full border-white/20 py-1.5 text-[10px] text-white"
                        disabled={Boolean(busyBookingId)}
                        aria-busy={busyBookingId === b.id}
                        onClick={() => handleCancel(b.id)}
                      >
                        {busyBookingId === b.id ? 'Cancelling…' : 'Cancel (valid policy)'}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card className="border-white/10 bg-zinc-950 p-4">
              <h2 className="text-xs font-semibold uppercase tracking-strong text-brand-accent">
                Waiting list
              </h2>
              {!loggedIn ? (
                <p className="mt-3 text-xs text-white/55">Sign in to manage your queue entries.</p>
              ) : waitlistEntries.length === 0 ? (
                <p className="mt-3 text-xs text-white/55">You are not on any waiting list.</p>
              ) : (
                <div className="mt-3 space-y-4">
                  {pendingOffers.length > 0 ? (
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wide text-white/45">
                        Confirm before timeout
                      </p>
                      <ul className="mt-2 space-y-2">
                        {pendingOffers.map((e) => (
                          <li
                            key={e.id}
                            className="rounded-md border border-brand-accent/40 bg-brand-accent/10 p-3 text-xs"
                          >
                            <p className="font-semibold">{e.classTitle}</p>
                            <p className="mt-0.5 text-white/65">
                              {formatSessionRange(e.classStartsAt, null)}
                            </p>
                            {e.confirmationDeadline ? (
                              <p className="mt-1 text-[10px] text-white/50">
                                Respond by {new Date(e.confirmationDeadline).toLocaleString()}
                              </p>
                            ) : null}
                            <div className="mt-2 flex gap-2">
                              <Button
                                type="button"
                                variant="accent"
                                className="flex-1 py-1.5 text-[10px]"
                                disabled={Boolean(busyWaitlistEntryId)}
                                aria-busy={busyWaitlistEntryId === e.id}
                                onClick={() => handleConfirmOffer(e.id)}
                              >
                                {busyWaitlistEntryId === e.id ? 'Working…' : 'Confirm & book'}
                              </Button>
                              <Button
                                type="button"
                                variant="secondary"
                                className="flex-1 border-white/25 py-1.5 text-[10px] text-white"
                                disabled={Boolean(busyWaitlistEntryId)}
                                aria-busy={busyWaitlistEntryId === e.id}
                                onClick={() => handleDeclineOffer(e.id)}
                              >
                                Decline
                              </Button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {fifoEntries.length > 0 ? (
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wide text-white/45">
                        Queued (FIFO order)
                      </p>
                      <ul className="mt-2 space-y-2">
                        {fifoEntries.map((e) => (
                          <li
                            key={e.id}
                            className="rounded-md border border-white/10 bg-black/30 p-3 text-xs"
                          >
                            <p className="font-semibold">{e.classTitle}</p>
                            <p className="mt-0.5 text-white/55">
                              Joined {new Date(e.joinedAt).toLocaleString()}
                            </p>
                            {e.fifoQueuePosition != null ? (
                              <p className="mt-1 text-[10px] text-brand-accent">
                                Queue position: {e.fifoQueuePosition}
                              </p>
                            ) : null}
                            <span className="mt-2 inline-block rounded-full border border-white/25 px-2 py-0.5 text-[10px] uppercase tracking-wide text-white/60">
                              {e.status}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {settledEntries.length > 0 ? (
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wide text-white/45">
                        History (accepted / expired)
                      </p>
                      <ul className="mt-2 space-y-2">
                        {settledEntries.map((e) => (
                          <li
                            key={e.id}
                            className="rounded-md border border-white/10 bg-black/25 p-3 text-[11px] text-white/70"
                          >
                            <span className="font-semibold text-white">{e.classTitle}</span>
                            <span className="float-right uppercase tracking-wide">
                              {e.status}
                              {e.status === 'accepted' && e.bookingId ? (
                                <span className="ml-2 text-[10px] text-white/40">· booked</span>
                              ) : null}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              )}
            </Card>
          </div>
        </div>
      </Container>
    </section>
  )
}

export default BookingCalendar

import { useCallback, useEffect, useState } from 'react'
import Button from '../components/Button'
import Card from '../components/Card'
import Container from '../layouts/Container'
import { ApiClientError, createDropInCheckout, fetchDropInClasses } from '../lib/api'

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

function readCheckoutMessageFromUrl() {
  if (typeof window === 'undefined') return { success: false, cancel: false, sessionId: null }
  const q = new URLSearchParams(window.location.search)
  return {
    success: q.get('dropInSuccess') === '1',
    cancel: q.get('dropInCancel') === '1',
    sessionId: q.get('session_id'),
  }
}

function DropInBooking() {
  const [classes, setClasses] = useState([])
  const [loading, setLoading] = useState(true)
  const [banner, setBanner] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [terms, setTerms] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setBanner(null)
    try {
      const res = await fetchDropInClasses()
      setClasses(Array.isArray(res.classes) ? res.classes : [])
    } catch (err) {
      console.error('Failed to load classes:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    const { success, cancel, sessionId } = readCheckoutMessageFromUrl()
    if (success) {
      setBanner({
        kind: 'ok',
        text: sessionId
          ? 'Payment received. Your drop-in is confirmed — check your email for details.'
          : 'Payment received. If you completed checkout, check your email for confirmation.',
      })
      window.history.replaceState({}, '', window.location.pathname)
    } else if (cancel) {
      setBanner({ kind: 'err', text: 'Checkout was cancelled. You have not been charged.' })
      window.history.replaceState({}, '', window.location.pathname)
    }
  }, [])

  const selected = classes.find((c) => c.id === selectedId) ?? null

  const handlePay = async () => {
    if (!selectedId) {
      setBanner({ kind: 'err', text: 'Select a class first.' })
      return
    }
    if (!terms) {
      setBanner({ kind: 'err', text: 'Please accept the terms to continue.' })
      return
    }
    setSubmitting(true)
    setBanner(null)
    try {
      const out = await createDropInCheckout({
        classId: selectedId,
        guestFullName: fullName,
        guestEmail: email,
        guestPhone: phone,
        termsAccepted: terms,
      })
      const url = out.checkoutUrl
      if (typeof url === 'string' && url.startsWith('http')) {
        window.location.href = url
        return
      }
      setBanner({ kind: 'err', text: 'Checkout URL missing. Is Stripe configured?' })
    } catch (err) {
      setBanner({
        kind: 'err',
        text: err instanceof ApiClientError ? err.message : 'Could not start checkout.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="min-h-screen bg-brand-primary py-8 text-white">
      <Container>
        <header className="mb-8 text-center space-y-2">
          <p className="text-xs font-semibold uppercase tracking-strong text-brand-accent">
            Guest booking
          </p>
          <h1 className="text-3xl sm:text-4xl">Drop-in — pay online</h1>
          <p className="mx-auto max-w-xl text-sm text-white/65">
            No account required. Choose a session, enter your details, accept the terms, and pay securely.
            Your spot is only reserved after successful payment.
          </p>
        </header>

        {banner ? (
          <div
            className={`mx-auto mb-6 max-w-2xl rounded-gym border px-4 py-3 text-sm ${
              banner.kind === 'ok'
                ? 'border-brand-accent/40 bg-brand-accent/10 text-brand-background'
                : 'border-red-400/35 bg-red-950/55 text-red-100'
            }`}
          >
            {banner.text}
          </div>
        ) : null}

        <div className="mx-auto grid max-w-4xl gap-6 lg:grid-cols-[1fr_320px]">
          <Card className="border-white/10 bg-zinc-950 p-5">
            <h2 className="text-xs font-semibold uppercase tracking-strong text-brand-accent">
              1. Select a class
            </h2>
            {loading ? (
              <p className="mt-4 text-sm text-white/55">Loading…</p>
            ) : classes.length === 0 ? (
              <p className="mt-4 text-sm text-white/55">
                No drop-in sessions are open right now. Check back later.
              </p>
            ) : (
              <ul className="mt-4 space-y-2">
                {classes.map((cls) => {
                  const disabled = cls.isDropInFull
                  return (
                    <li key={cls.id}>
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => setSelectedId(cls.id)}
                        className={`w-full rounded-gym border px-4 py-3 text-left text-sm transition ${
                          selectedId === cls.id
                            ? 'border-brand-accent bg-brand-accent/15'
                            : disabled
                              ? 'cursor-not-allowed border-white/10 bg-black/20 text-white/40'
                              : 'border-white/15 bg-black/30 hover:border-brand-accent/50'
                        }`}
                      >
                        <span className="font-semibold">{cls.title}</span>
                        {cls.coachName ? (
                          <span className="block text-xs text-white/55">{cls.coachName}</span>
                        ) : null}
                        <span className="mt-1 block text-[11px] text-brand-accent">
                          {formatSessionRange(cls.startsAt, cls.endsAt)}
                        </span>
                        <span className="mt-1 block text-[11px] text-white/50">
                          {disabled ? (
                            'Drop-in full'
                          ) : (
                            <>
                              {formatMoneyEurFromCents(cls.dropInPriceCents)} ·{' '}
                              <span className="text-brand-accent">{cls.spotsAvailableForDropIn}</span> drop-in
                              spots left
                            </>
                          )}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>

          <Card className="h-fit border-white/10 bg-zinc-950 p-5">
            <h2 className="text-xs font-semibold uppercase tracking-strong text-brand-accent">
              2. Your details &amp; pay
            </h2>
            <div className="mt-4 space-y-3">
              <label className="block text-xs text-white/60">
                Full name
                <input
                  className="mt-1 w-full rounded-md border border-white/15 bg-black/40 px-3 py-2 text-sm text-white"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  autoComplete="name"
                />
              </label>
              <label className="block text-xs text-white/60">
                Email
                <input
                  type="email"
                  className="mt-1 w-full rounded-md border border-white/15 bg-black/40 px-3 py-2 text-sm text-white"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
              </label>
              <label className="block text-xs text-white/60">
                Phone
                <input
                  type="tel"
                  className="mt-1 w-full rounded-md border border-white/15 bg-black/40 px-3 py-2 text-sm text-white"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  autoComplete="tel"
                />
              </label>
              <label className="flex cursor-pointer items-start gap-2 text-xs text-white/75">
                <input
                  type="checkbox"
                  checked={terms}
                  onChange={(e) => setTerms(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  I accept the gym&apos;s terms, waiver, and cancellation policy for drop-in visits.
                </span>
              </label>
            </div>
            {selected ? (
              <p className="mt-4 text-xs text-white/55">
                Total:{' '}
                <strong className="text-brand-accent">
                  {formatMoneyEurFromCents(selected.dropInPriceCents)}
                </strong>
              </p>
            ) : null}
            <Button
              type="button"
              variant="accent"
              className="mt-4 w-full"
              disabled={submitting || !selectedId || (selected?.isDropInFull ?? false)}
              onClick={handlePay}
            >
              {submitting ? 'Redirecting…' : 'Continue to payment'}
            </Button>
            <p className="mt-3 text-[10px] text-white/45">
              You will complete payment on Stripe. We never store your card number on our servers.
            </p>
          </Card>
        </div>
      </Container>
    </section>
  )
}

export default DropInBooking

import { useEffect, useMemo, useState } from 'react'
import AdminDataTable from '../components/AdminDataTable'
import AdminAnalytics from '../components/AdminAnalytics'
import AdminExport from '../components/AdminExport'
import AdminImport from '../components/AdminImport'
import AdminAuditLogs from '../components/AdminAuditLogs'
import AdminBookingOperations from '../components/AdminBookingOperations'
import Button from '../components/Button'
import Container from '../layouts/Container'
import Card from '../components/Card'
import {
  ApiClientError,
  cancelAdminClassOccurrence,
  createAdminOneTimeClass,
  createAdminRecurringSchedule,
  deleteAdminScheduleClosure,
  fetchAdminClasses,
  fetchAdminRecurringSchedules,
  fetchAdminScheduleClosures,
  patchClassDropIn,
  postAdminScheduleClosure,
  postAdminScheduleException,
  postAdminScheduleMaterialize,
} from '../lib/api'

const SECTIONS = [
  { id: 'analytics', label: 'Analytics' },
  { id: 'members', label: 'Members' },
  { id: 'classes', label: 'Classes' },
  { id: 'scheduling', label: 'Scheduling' },
  { id: 'bookings', label: 'Bookings' },
  { id: 'payments', label: 'Payments' },
  { id: 'export', label: 'Export Data' },
  { id: 'import', label: 'Import Data' },
  { id: 'audit', label: 'Audit Logs' },
]

const INITIAL_MEMBERS = [
  { id: 'm1', name: 'Ana García', email: 'ana@example.com', plan: 'Elite', status: 'Active', joined: '12 Mar 2026' },
  { id: 'm2', name: 'Marc Soler', email: 'marc@example.com', plan: 'Standard', status: 'Active', joined: '02 Apr 2026' },
  { id: 'm3', name: 'Laura Vidal', email: 'laura@example.com', plan: 'Elite', status: 'Paused', joined: '18 Jan 2026' },
  { id: 'm4', name: 'Joel Núñez', email: 'joel@example.com', plan: 'Drop-in', status: 'Active', joined: '28 Apr 2026' },
]

const INITIAL_CLASSES = [
  { id: 'c1', title: 'Olympic Lifting', coach: 'Marta R.', startsAt: 'Tue 6 May · 19:00', capacity: 12, booked: 9 },
  { id: 'c2', title: 'Power Clean Lab', coach: 'Arnau P.', startsAt: 'Wed 7 May · 18:00', capacity: 10, booked: 10 },
  { id: 'c3', title: 'Snatch Drills', coach: 'Leo F.', startsAt: 'Thu 8 May · 08:00', capacity: 8, booked: 4 },
  { id: 'c4', title: 'Weekend Open Gym', coach: '—', startsAt: 'Sat 10 May · 10:00', capacity: 20, booked: 11 },
]

const INITIAL_BOOKINGS = [
  { id: 'b1', member: 'Ana García', className: 'Olympic Lifting', status: 'Confirmed', date: '06 May 2026' },
  { id: 'b2', member: 'Marc Soler', className: 'Snatch Drills', status: 'Confirmed', date: '08 May 2026' },
  { id: 'b3', member: 'Laura Vidal', className: 'Power Clean Lab', status: 'Cancelled', date: '07 May 2026' },
  { id: 'b4', member: 'Joel Núñez', className: 'Weekend Open Gym', status: 'Confirmed', date: '10 May 2026' },
]

const INITIAL_PAYMENTS = [
  { id: 'p1', member: 'Ana García', amount: '€89.00', status: 'Completed', date: '01 May 2026' },
  { id: 'p2', member: 'Marc Soler', amount: '€49.00', status: 'Pending', date: '03 May 2026' },
  { id: 'p3', member: 'Laura Vidal', amount: '€89.00', status: 'Failed', date: '04 May 2026' },
  { id: 'p4', member: 'Joel Núñez', amount: '€25.00', status: 'Completed', date: '27 Apr 2026' },
]

function matchesSearch(row, query) {
  if (!query.trim()) return true
  const q = query.toLowerCase()
  return Object.values(row).some((v) => String(v).toLowerCase().includes(q))
}

function AdminDashboard() {
  const [section, setSection] = useState('analytics')
  const [search, setSearch] = useState('')
  const [members, setMembers] = useState(INITIAL_MEMBERS)
  const [classes, setClasses] = useState(INITIAL_CLASSES)
  const [bookings, setBookings] = useState(INITIAL_BOOKINGS)
  const [payments, setPayments] = useState(INITIAL_PAYMENTS)
  const [banner, setBanner] = useState(null)
  const [adminConfigSecret, setAdminConfigSecret] = useState('')
  const [apiClasses, setApiClasses] = useState(null)
  const [apiClassesErr, setApiClassesErr] = useState(null)
  const [apiClassesLoading, setApiClassesLoading] = useState(false)
  const [savingDropInId, setSavingDropInId] = useState(null)
  const [cancellingClassId, setCancellingClassId] = useState(null)
  const [recurringSchedules, setRecurringSchedules] = useState(null)
  const [scheduleClosures, setScheduleClosures] = useState(null)
  const [schedLoading, setSchedLoading] = useState(false)
  const [schedErr, setSchedErr] = useState(null)
  const [recurTitle, setRecurTitle] = useState('Weekly class')
  const [recurCoach, setRecurCoach] = useState('')
  const [recurCap, setRecurCap] = useState(12)
  const [recurWeekday, setRecurWeekday] = useState(1)
  const [recurTime, setRecurTime] = useState('19:00')
  const [recurDuration, setRecurDuration] = useState(60)
  const [recurStart, setRecurStart] = useState('2026-05-05')
  const [recurEnd, setRecurEnd] = useState('')
  const [closureDate, setClosureDate] = useState('')
  const [closureLabel, setClosureLabel] = useState('')
  const [oneTitle, setOneTitle] = useState('Open gym')
  const [oneCoach, setOneCoach] = useState('')
  const [oneStarts, setOneStarts] = useState('2026-05-10T10:00:00')
  const [oneEnds, setOneEnds] = useState('2026-05-10T11:30:00')
  const [oneCap, setOneCap] = useState(20)
  const [exScheduleId, setExScheduleId] = useState('')
  const [exDate, setExDate] = useState('')
  const [exKind, setExKind] = useState('cancelled')
  const [exTime, setExTime] = useState('20:00')
  const [exDuration, setExDuration] = useState(60)

  const filteredMembers = useMemo(
    () => members.filter((r) => matchesSearch(r, search)),
    [members, search],
  )
  const filteredClasses = useMemo(
    () => classes.filter((r) => matchesSearch(r, search)),
    [classes, search],
  )
  const filteredBookings = useMemo(
    () => bookings.filter((r) => matchesSearch(r, search)),
    [bookings, search],
  )
  const filteredPayments = useMemo(
    () => payments.filter((r) => matchesSearch(r, search)),
    [payments, search],
  )

  const handleEdit = (kind, row) => {
    setBanner({ type: 'edit', kind, row })
  }

  const loadLiveClasses = async () => {
    setApiClassesErr(null)
    setApiClassesLoading(true)
    try {
      const res = await fetchAdminClasses(adminConfigSecret)
      setApiClasses(Array.isArray(res.classes) ? res.classes : [])
    } catch (err) {
      setApiClasses(null)
      setApiClassesErr(err instanceof ApiClientError ? err.message : 'Request failed.')
    } finally {
      setApiClassesLoading(false)
    }
  }

  const saveDropInRow = async (row, dropInCapacity, dropInPriceCents) => {
    setSavingDropInId(row.id)
    setApiClassesErr(null)
    try {
      await patchClassDropIn(adminConfigSecret, {
        classId: row.id,
        dropInCapacity: Number(dropInCapacity),
        dropInPriceCents: Number(dropInPriceCents),
      })
      await loadLiveClasses()
    } catch (err) {
      setApiClassesErr(err instanceof ApiClientError ? err.message : 'Save failed.')
    } finally {
      setSavingDropInId(null)
    }
  }

  const cancelClassOccurrence = async (classId) => {
    setCancellingClassId(classId)
    setApiClassesErr(null)
    try {
      await cancelAdminClassOccurrence(adminConfigSecret, classId)
      await loadLiveClasses()
    } catch (err) {
      setApiClassesErr(err instanceof ApiClientError ? err.message : 'Cancel failed.')
    } finally {
      setCancellingClassId(null)
    }
  }

  const loadSchedulingData = async () => {
    setSchedErr(null)
    setSchedLoading(true)
    try {
      const [s, c] = await Promise.all([
        fetchAdminRecurringSchedules(adminConfigSecret),
        fetchAdminScheduleClosures(adminConfigSecret),
      ])
      setRecurringSchedules(Array.isArray(s.schedules) ? s.schedules : [])
      setScheduleClosures(Array.isArray(c.closures) ? c.closures : [])
    } catch (err) {
      setSchedErr(err instanceof ApiClientError ? err.message : 'Failed to load schedules.')
      setRecurringSchedules(null)
      setScheduleClosures(null)
    } finally {
      setSchedLoading(false)
    }
  }

  const submitRecurring = async () => {
    setSchedErr(null)
    try {
      await createAdminRecurringSchedule(adminConfigSecret, {
        title: recurTitle,
        coachName: recurCoach || undefined,
        capacity: Number(recurCap),
        recurrenceWeekday: Number(recurWeekday),
        localStartTime: recurTime,
        durationMinutes: Number(recurDuration),
        recurrenceStartDate: recurStart,
        recurrenceEndDate: recurEnd.trim() || undefined,
      })
      await loadSchedulingData()
      await postAdminScheduleMaterialize(adminConfigSecret)
    } catch (err) {
      setSchedErr(err instanceof ApiClientError ? err.message : 'Create recurring failed.')
    }
  }

  const submitClosure = async () => {
    setSchedErr(null)
    try {
      await postAdminScheduleClosure(adminConfigSecret, {
        closureDate,
        label: closureLabel || undefined,
      })
      setClosureDate('')
      setClosureLabel('')
      await loadSchedulingData()
      await postAdminScheduleMaterialize(adminConfigSecret)
    } catch (err) {
      setSchedErr(err instanceof ApiClientError ? err.message : 'Closure failed.')
    }
  }

  const removeClosure = async (d) => {
    setSchedErr(null)
    try {
      await deleteAdminScheduleClosure(adminConfigSecret, d)
      await loadSchedulingData()
      await postAdminScheduleMaterialize(adminConfigSecret)
    } catch (err) {
      setSchedErr(err instanceof ApiClientError ? err.message : 'Delete closure failed.')
    }
  }

  const submitOneTime = async () => {
    setSchedErr(null)
    try {
      await createAdminOneTimeClass(adminConfigSecret, {
        title: oneTitle,
        coachName: oneCoach || undefined,
        startsAt: oneStarts,
        endsAt: oneEnds,
        capacity: Number(oneCap),
      })
      await loadLiveClasses()
    } catch (err) {
      setSchedErr(err instanceof ApiClientError ? err.message : 'One-time create failed.')
    }
  }

  const submitException = async () => {
    setSchedErr(null)
    try {
      const body =
        exKind === 'override'
          ? {
              exceptionDate: exDate,
              exceptionKind: 'override',
              overrideLocalStartTime: exTime,
              overrideDurationMinutes: Number(exDuration),
            }
          : { exceptionDate: exDate, exceptionKind: 'cancelled' }
      await postAdminScheduleException(adminConfigSecret, exScheduleId.trim(), body)
      await loadSchedulingData()
      await postAdminScheduleMaterialize(adminConfigSecret)
    } catch (err) {
      setSchedErr(err instanceof ApiClientError ? err.message : 'Exception failed.')
    }
  }

  const runMaterialize = async () => {
    setSchedErr(null)
    try {
      await postAdminScheduleMaterialize(adminConfigSecret)
      await loadLiveClasses()
      await loadSchedulingData()
    } catch (err) {
      setSchedErr(err instanceof ApiClientError ? err.message : 'Materialize failed.')
    }
  }

  const handleDelete = (kind, row) => {
    const label =
      kind === 'members'
        ? 'member'
        : kind === 'classes'
          ? 'class'
          : kind === 'bookings'
            ? 'booking'
            : 'payment'
    const ok = window.confirm(`Delete this ${label}? (demo — no API call)`)
    if (!ok) return

    if (kind === 'members') setMembers((prev) => prev.filter((r) => r.id !== row.id))
    if (kind === 'classes') setClasses((prev) => prev.filter((r) => r.id !== row.id))
    if (kind === 'bookings') setBookings((prev) => prev.filter((r) => r.id !== row.id))
    if (kind === 'payments') setPayments((prev) => prev.filter((r) => r.id !== row.id))
    setBanner({ type: 'deleted', kind, row })
  }

  return (
    <section className="min-h-screen bg-brand-primary text-white">
      <Container className="py-8">
        <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
          <aside className="h-fit rounded-gym border border-white/10 bg-zinc-950 p-5">
            <p className="text-xs font-semibold uppercase tracking-strong text-brand-accent">
              Halterofilia Barcelona
            </p>
            <h2 className="mt-2 text-xl">Admin</h2>
            <nav className="mt-6 space-y-2" aria-label="Admin sections">
              {SECTIONS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setSection(s.id)
                    setSearch('')
                  }}
                  className={`w-full rounded-md border px-3 py-2 text-left text-xs font-bold uppercase tracking-strong transition ${
                    section === s.id
                      ? 'border-brand-accent bg-brand-accent text-black'
                      : 'border-white/15 text-white/85 hover:border-brand-accent hover:text-brand-accent'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </nav>
          </aside>

          <div className="space-y-6">
            <header className="rounded-gym border border-white/10 bg-zinc-950 px-5 py-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-strong text-brand-accent">
                    Control panel
                  </p>
                  <h1 className="mt-1 text-2xl">
                    {SECTIONS.find((s) => s.id === section)?.label ?? 'Admin'}
                  </h1>
                </div>
                <p className="text-xs text-white/50">Mock data · no backend</p>
              </div>
            </header>

            {banner ? (
              <div
                className={`rounded-gym border px-4 py-3 text-sm ${
                  banner.type === 'deleted'
                    ? 'border-brand-accent/40 bg-brand-accent/10 text-white'
                    : 'border-white/15 bg-black/40 text-white/90'
                }`}
              >
                {banner.type === 'deleted' ? (
                  <>
                    Removed <span className="font-semibold text-brand-accent">{banner.row.id}</span> from{' '}
                    {banner.kind}.
                  </>
                ) : (
                  <>
                    Edit (demo):{' '}
                    <span className="font-semibold text-brand-accent">
                      {banner.row.name ?? banner.row.title ?? banner.row.member ?? banner.row.id}
                    </span>{' '}
                    — connect API later.
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setBanner(null)}
                  className="ml-3 text-xs font-bold uppercase tracking-wide text-brand-accent underline-offset-2 hover:underline"
                >
                  Dismiss
                </button>
              </div>
            ) : null}

            {section === 'analytics' ? (
              <AdminAnalytics adminConfigSecret={adminConfigSecret} />
            ) : null}

            {section === 'export' ? (
              <AdminExport adminConfigSecret={adminConfigSecret} />
            ) : null}

            {section === 'import' ? (
              <AdminImport adminConfigSecret={adminConfigSecret} />
            ) : null}

            {section === 'audit' ? (
              <AdminAuditLogs adminConfigSecret={adminConfigSecret} />
            ) : null}

            {section === 'members' ? (
              <AdminDataTable
                searchQuery={search}
                onSearchChange={setSearch}
                searchPlaceholder="Search members by name, email, plan…"
                emptyMessage="No members match your search."
                columns={[
                  { key: 'name', header: 'Name' },
                  { key: 'email', header: 'Email' },
                  { key: 'plan', header: 'Plan' },
                  {
                    key: 'status',
                    header: 'Status',
                    render: (row) => (
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                          row.status === 'Active'
                            ? 'border-brand-accent/60 text-brand-accent'
                            : 'border-white/25 text-white/60'
                        }`}
                      >
                        {row.status}
                      </span>
                    ),
                  },
                  { key: 'joined', header: 'Joined' },
                ]}
                rows={filteredMembers}
                onEdit={(row) => handleEdit('members', row)}
                onDelete={(row) => handleDelete('members', row)}
              />
            ) : null}

            {section === 'classes' ? (
              <Card className="border-brand-accent/30 bg-zinc-950 p-5">
                <h2 className="text-sm font-semibold uppercase tracking-strong text-brand-accent">
                  Live API — drop-in limits
                </h2>
                <p className="mt-2 text-xs text-white/55">
                  Uses <code className="text-white/80">ADMIN_CONFIG_SECRET</code> (same header as booking policy).
                  Set per-class drop-in slot cap and price (cents). Use <strong>0</strong> capacity to disable
                  drop-ins for a class.
                </p>
                <div className="mt-4 flex flex-wrap items-end gap-3">
                  <label className="block min-w-[12rem] text-xs text-white/60">
                    Admin secret
                    <input
                      type="password"
                      className="mt-1 w-full rounded-md border border-white/15 bg-black/40 px-3 py-2 text-sm text-white"
                      value={adminConfigSecret}
                      onChange={(e) => setAdminConfigSecret(e.target.value)}
                      autoComplete="off"
                    />
                  </label>
                  <Button
                    type="button"
                    variant="secondary"
                    className="border-white/25 py-2 text-xs text-white"
                    disabled={apiClassesLoading || !adminConfigSecret.trim()}
                    onClick={loadLiveClasses}
                  >
                    {apiClassesLoading ? 'Loading…' : 'Load classes'}
                  </Button>
                </div>
                {apiClassesErr ? (
                  <p className="mt-3 text-sm text-red-300">{apiClassesErr}</p>
                ) : null}
                {apiClasses && apiClasses.length > 0 ? (
                  <ul className="mt-4 max-h-64 space-y-2 overflow-y-auto text-xs">
                    {apiClasses.map((c) => (
                      <DropInAdminRow
                        key={c.id}
                        row={c}
                        saving={savingDropInId === c.id}
                        cancelling={cancellingClassId === c.id}
                        onSave={saveDropInRow}
                        onCancelOccurrence={cancelClassOccurrence}
                      />
                    ))}
                  </ul>
                ) : null}
              </Card>
            ) : null}

            {section === 'scheduling' ? (
              <div className="space-y-6">
                <Card className="border-white/10 bg-zinc-950 p-5">
                  <h2 className="text-sm font-semibold uppercase tracking-strong text-brand-accent">
                    Advanced scheduling
                  </h2>
                  <p className="mt-2 text-xs text-white/55">
                    Recurring templates materialize into real <code className="text-white/80">classes</code> rows
                    (horizon: <code className="text-white/80">SCHEDULE_HORIZON_DAYS</code>, default 56). ISO weekday:{' '}
                    <strong>1 = Monday … 7 = Sunday</strong>. Use materialize after edits.
                  </p>
                  <div className="mt-4 flex flex-wrap items-end gap-3">
                    <label className="block min-w-[12rem] text-xs text-white/60">
                      Admin secret
                      <input
                        type="password"
                        className="mt-1 w-full rounded-md border border-white/15 bg-black/40 px-3 py-2 text-sm text-white"
                        value={adminConfigSecret}
                        onChange={(e) => setAdminConfigSecret(e.target.value)}
                        autoComplete="off"
                      />
                    </label>
                    <Button
                      type="button"
                      variant="secondary"
                      className="border-white/25 py-2 text-xs text-white"
                      disabled={schedLoading || !adminConfigSecret.trim()}
                      onClick={loadSchedulingData}
                    >
                      {schedLoading ? 'Loading…' : 'Load templates & closures'}
                    </Button>
                    <Button
                      type="button"
                      variant="accent"
                      className="py-2 text-xs"
                      disabled={!adminConfigSecret.trim()}
                      onClick={runMaterialize}
                    >
                      Materialize now
                    </Button>
                  </div>
                  {schedErr ? <p className="mt-3 text-sm text-red-300">{schedErr}</p> : null}
                </Card>

                <Card className="border-white/10 bg-zinc-950 p-5">
                  <h3 className="text-xs font-bold uppercase tracking-strong text-brand-accent">
                    New recurring (weekly)
                  </h3>
                  <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                    <label className="text-white/60">
                      Title
                      <input
                        className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1 text-white"
                        value={recurTitle}
                        onChange={(e) => setRecurTitle(e.target.value)}
                      />
                    </label>
                    <label className="text-white/60">
                      Coach
                      <input
                        className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1 text-white"
                        value={recurCoach}
                        onChange={(e) => setRecurCoach(e.target.value)}
                      />
                    </label>
                    <label className="text-white/60">
                      Capacity
                      <input
                        type="number"
                        className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1 text-white"
                        value={recurCap}
                        onChange={(e) => setRecurCap(e.target.value)}
                      />
                    </label>
                    <label className="text-white/60">
                      Weekday (1–7, Mon–Sun)
                      <input
                        type="number"
                        min={1}
                        max={7}
                        className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1 text-white"
                        value={recurWeekday}
                        onChange={(e) => setRecurWeekday(e.target.value)}
                      />
                    </label>
                    <label className="text-white/60">
                      Local start (HH:MM)
                      <input
                        className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1 text-white"
                        value={recurTime}
                        onChange={(e) => setRecurTime(e.target.value)}
                      />
                    </label>
                    <label className="text-white/60">
                      Duration (min)
                      <input
                        type="number"
                        className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1 text-white"
                        value={recurDuration}
                        onChange={(e) => setRecurDuration(e.target.value)}
                      />
                    </label>
                    <label className="text-white/60">
                      Start date (YYYY-MM-DD)
                      <input
                        className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1 text-white"
                        value={recurStart}
                        onChange={(e) => setRecurStart(e.target.value)}
                      />
                    </label>
                    <label className="text-white/60">
                      End date (optional)
                      <input
                        className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1 text-white"
                        value={recurEnd}
                        onChange={(e) => setRecurEnd(e.target.value)}
                      />
                    </label>
                  </div>
                  <Button
                    type="button"
                    variant="accent"
                    className="mt-3 py-2 text-xs"
                    disabled={!adminConfigSecret.trim()}
                    onClick={submitRecurring}
                  >
                    Create recurring &amp; materialize
                  </Button>
                </Card>

                <Card className="border-white/10 bg-zinc-950 p-5">
                  <h3 className="text-xs font-bold uppercase tracking-strong text-brand-accent">
                    One-time class
                  </h3>
                  <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                    <label className="text-white/60">
                      Title
                      <input
                        className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1 text-white"
                        value={oneTitle}
                        onChange={(e) => setOneTitle(e.target.value)}
                      />
                    </label>
                    <label className="text-white/60">
                      Coach
                      <input
                        className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1 text-white"
                        value={oneCoach}
                        onChange={(e) => setOneCoach(e.target.value)}
                      />
                    </label>
                    <label className="text-white/60">
                      Starts (ISO local)
                      <input
                        className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1 text-white"
                        value={oneStarts}
                        onChange={(e) => setOneStarts(e.target.value)}
                      />
                    </label>
                    <label className="text-white/60">
                      Ends (ISO local)
                      <input
                        className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1 text-white"
                        value={oneEnds}
                        onChange={(e) => setOneEnds(e.target.value)}
                      />
                    </label>
                    <label className="text-white/60">
                      Capacity
                      <input
                        type="number"
                        className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1 text-white"
                        value={oneCap}
                        onChange={(e) => setOneCap(e.target.value)}
                      />
                    </label>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    className="mt-3 border-white/25 py-2 text-xs text-white"
                    disabled={!adminConfigSecret.trim()}
                    onClick={submitOneTime}
                  >
                    Create one-time session
                  </Button>
                </Card>

                <Card className="border-white/10 bg-zinc-950 p-5">
                  <h3 className="text-xs font-bold uppercase tracking-strong text-brand-accent">
                    Gym closures (holidays)
                  </h3>
                  <div className="mt-3 flex flex-wrap items-end gap-2 text-xs">
                    <label className="text-white/60">
                      Date
                      <input
                        className="mt-1 rounded border border-white/15 bg-black/40 px-2 py-1 text-white"
                        value={closureDate}
                        onChange={(e) => setClosureDate(e.target.value)}
                        placeholder="YYYY-MM-DD"
                      />
                    </label>
                    <label className="text-white/60">
                      Label
                      <input
                        className="mt-1 rounded border border-white/15 bg-black/40 px-2 py-1 text-white"
                        value={closureLabel}
                        onChange={(e) => setClosureLabel(e.target.value)}
                      />
                    </label>
                    <Button
                      type="button"
                      variant="accent"
                      className="py-2 text-xs"
                      disabled={!adminConfigSecret.trim() || !closureDate.trim()}
                      onClick={submitClosure}
                    >
                      Add closure
                    </Button>
                  </div>
                  {scheduleClosures && scheduleClosures.length > 0 ? (
                    <ul className="mt-3 space-y-1 text-xs text-white/70">
                      {scheduleClosures.map((cl) => (
                        <li key={cl.closureDate} className="flex items-center justify-between gap-2">
                          <span>
                            {cl.closureDate}
                            {cl.label ? ` — ${cl.label}` : ''}
                          </span>
                          <button
                            type="button"
                            className="text-red-300 underline"
                            onClick={() => removeClosure(cl.closureDate)}
                          >
                            Remove
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </Card>

                <Card className="border-white/10 bg-zinc-950 p-5">
                  <h3 className="text-xs font-bold uppercase tracking-strong text-brand-accent">
                    Series exception (cancel / override one date)
                  </h3>
                  <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                    <label className="text-white/60 sm:col-span-2">
                      Schedule ID (UUID)
                      <input
                        className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1 font-mono text-[11px] text-white"
                        value={exScheduleId}
                        onChange={(e) => setExScheduleId(e.target.value)}
                      />
                    </label>
                    <label className="text-white/60">
                      Exception date
                      <input
                        className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1 text-white"
                        value={exDate}
                        onChange={(e) => setExDate(e.target.value)}
                      />
                    </label>
                    <label className="text-white/60">
                      Kind
                      <select
                        className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1 text-white"
                        value={exKind}
                        onChange={(e) => setExKind(e.target.value)}
                      >
                        <option value="cancelled">cancelled</option>
                        <option value="override">override</option>
                      </select>
                    </label>
                    {exKind === 'override' ? (
                      <>
                        <label className="text-white/60">
                          New start time
                          <input
                            className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1 text-white"
                            value={exTime}
                            onChange={(e) => setExTime(e.target.value)}
                          />
                        </label>
                        <label className="text-white/60">
                          Duration (min)
                          <input
                            type="number"
                            className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1 text-white"
                            value={exDuration}
                            onChange={(e) => setExDuration(e.target.value)}
                          />
                        </label>
                      </>
                    ) : null}
                  </div>
                  <Button
                    type="button"
                    variant="accent"
                    className="mt-3 py-2 text-xs"
                    disabled={!adminConfigSecret.trim() || !exScheduleId.trim() || !exDate.trim()}
                    onClick={submitException}
                  >
                    Save exception &amp; materialize
                  </Button>
                </Card>

                {recurringSchedules && recurringSchedules.length > 0 ? (
                  <Card className="border-white/10 bg-zinc-950 p-5">
                    <h3 className="text-xs font-bold uppercase tracking-strong text-brand-accent">
                      Recurring templates
                    </h3>
                    <ul className="mt-3 max-h-48 space-y-2 overflow-y-auto text-xs text-white/75">
                      {recurringSchedules.map((s) => (
                        <li key={s.id} className="rounded border border-white/10 bg-black/30 p-2 font-mono text-[11px]">
                          <span className="text-white">{s.title}</span> · id {s.id} · weekday {s.recurrenceWeekday} ·{' '}
                          {String(s.localStartTime)} · {s.durationMinutes}m · active {String(s.isActive)}
                        </li>
                      ))}
                    </ul>
                  </Card>
                ) : null}
              </div>
            ) : null}

            {section === 'classes' ? (
              <AdminDataTable
                searchQuery={search}
                onSearchChange={setSearch}
                searchPlaceholder="Search classes by title, coach, time…"
                emptyMessage="No classes match your search."
                columns={[
                  { key: 'title', header: 'Class' },
                  { key: 'coach', header: 'Coach' },
                  { key: 'startsAt', header: 'Schedule' },
                  { key: 'capacity', header: 'Cap.' },
                  {
                    key: 'booked',
                    header: 'Booked',
                    render: (row) => (
                      <span
                        className={
                          row.booked >= row.capacity
                            ? 'font-semibold text-red-400'
                            : 'text-brand-accent'
                        }
                      >
                        {row.booked}/{row.capacity}
                      </span>
                    ),
                  },
                ]}
                rows={filteredClasses}
                onEdit={(row) => handleEdit('classes', row)}
                onDelete={(row) => handleDelete('classes', row)}
              />
            ) : null}

            {section === 'bookings' ? (
              <div className="space-y-6">
                <AdminDataTable
                  searchQuery={search}
                  onSearchChange={setSearch}
                  searchPlaceholder="Search bookings by member, class, status…"
                  emptyMessage="No bookings match your search."
                  columns={[
                    { key: 'member', header: 'Member' },
                    { key: 'className', header: 'Class' },
                    {
                      key: 'status',
                      header: 'Status',
                      render: (row) => (
                        <span className="rounded-full border border-white/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white/80">
                          {row.status}
                        </span>
                      ),
                    },
                    { key: 'date', header: 'Date' },
                  ]}
                  rows={filteredBookings}
                  onEdit={(row) => handleEdit('bookings', row)}
                  onDelete={(row) => handleDelete('bookings', row)}
                />

                <AdminBookingOperations adminConfigSecret={adminConfigSecret} />
              </div>
            ) : null}

            {section === 'payments' ? (
              <AdminDataTable
                searchQuery={search}
                onSearchChange={setSearch}
                searchPlaceholder="Search payments by member, amount, status…"
                emptyMessage="No payments match your search."
                columns={[
                  { key: 'member', header: 'Member' },
                  { key: 'amount', header: 'Amount' },
                  {
                    key: 'status',
                    header: 'Status',
                    render: (row) => (
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                          row.status === 'Pending'
                            ? 'border-brand-accent text-brand-accent'
                            : row.status === 'Failed'
                              ? 'border-red-400/50 text-red-400'
                              : 'border-white/25 text-white/70'
                        }`}
                      >
                        {row.status}
                      </span>
                    ),
                  },
                  { key: 'date', header: 'Date' },
                ]}
                rows={filteredPayments}
                onEdit={(row) => handleEdit('payments', row)}
                onDelete={(row) => handleDelete('payments', row)}
              />
            ) : null}
          </div>
        </div>
      </Container>
    </section>
  )
}

/** @param {{ row: object; saving: boolean; cancelling?: boolean; onSave: (row: object, cap: number, price: number) => Promise<void>; onCancelOccurrence?: (id: string) => Promise<void> }} props */
function DropInAdminRow({ row, saving, cancelling = false, onSave, onCancelOccurrence }) {
  const [cap, setCap] = useState(row.dropInCapacity)
  const [price, setPrice] = useState(row.dropInPriceCents)
  useEffect(() => {
    setCap(row.dropInCapacity)
    setPrice(row.dropInPriceCents)
  }, [row.dropInCapacity, row.dropInPriceCents])
  return (
    <li className="rounded-md border border-white/10 bg-black/30 p-3">
      <div className="font-semibold text-white">{row.title}</div>
      <div className="text-[10px] text-white/45">
        {row.id} · cap {row.capacity} · starts {new Date(row.startsAt).toLocaleString()}
        {row.cancelledAt ? (
          <span className="ml-2 font-bold text-red-400">CANCELLED</span>
        ) : null}
        {row.scheduleId ? (
          <span className="ml-2 text-brand-accent">recurring</span>
        ) : (
          <span className="ml-2 text-white/40">one-off</span>
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <label className="text-white/55">
          Drop-in slots
          <input
            type="number"
            min={0}
            className="ml-1 w-16 rounded border border-white/20 bg-black/50 px-2 py-1 text-white"
            value={cap}
            onChange={(e) => setCap(e.target.value)}
          />
        </label>
        <label className="text-white/55">
          Price (¢)
          <input
            type="number"
            min={0}
            className="ml-1 w-20 rounded border border-white/20 bg-black/50 px-2 py-1 text-white"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </label>
        <Button
          type="button"
          variant="accent"
          className="py-1.5 text-[10px]"
          disabled={saving}
          onClick={() => onSave(row, cap, price)}
        >
          {saving ? 'Saving…' : 'Save'}
        </Button>
        {onCancelOccurrence && !row.cancelledAt ? (
          <Button
            type="button"
            variant="secondary"
            className="border-red-400/40 py-1.5 text-[10px] text-red-200"
            disabled={Boolean(cancelling)}
            onClick={() => onCancelOccurrence(row.id)}
          >
            {cancelling ? '…' : 'Cancel session'}
          </Button>
        ) : null}
      </div>
    </li>
  )
}

export default AdminDashboard

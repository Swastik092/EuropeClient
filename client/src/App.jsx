import { useMemo, useState } from 'react'
import AdminDashboard from './pages/AdminDashboard'
import BookingCalendar from './pages/BookingCalendar'
import DropInBooking from './pages/DropInBooking'
import Login from './pages/Login'
import MemberDashboard from './pages/MemberDashboard'

function readInitialPageFromUrl() {
  if (typeof window === 'undefined') return 'login'
  try {
    if (new URLSearchParams(window.location.search).get('page') === 'drop-in') return 'drop-in'
  } catch {
    /* ignore */
  }
  return 'login'
}

function App() {
  const [activePage, setActivePage] = useState(readInitialPageFromUrl)

  const authPage = useMemo(() => {
    if (activePage === 'admin') return <AdminDashboard />
    if (activePage === 'drop-in') return <DropInBooking />
    if (activePage === 'calendar') return <BookingCalendar />
    if (activePage === 'dashboard') return <MemberDashboard />
    return <Login />
  }, [activePage])

  const navItemClass = (page) =>
    [
      'rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-strong transition',
      activePage === page
        ? 'border-brand-accent bg-brand-accent text-black'
        : 'border-white/25 bg-transparent text-white hover:border-brand-accent hover:text-brand-accent',
    ].join(' ')

  return (
    <div className="bg-brand-primary antialiased">
      <header className="border-b border-white/10 bg-black/80 px-4 py-4 backdrop-blur">
        <nav className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => setActivePage('admin')}
            className={navItemClass('admin')}
          >
            Admin
          </button>
          <button
            type="button"
            onClick={() => setActivePage('dashboard')}
            className={navItemClass('dashboard')}
          >
            Dashboard
          </button>
          <button
            type="button"
            onClick={() => setActivePage('calendar')}
            className={navItemClass('calendar')}
          >
            Calendar
          </button>
          <button
            type="button"
            onClick={() => setActivePage('drop-in')}
            className={navItemClass('drop-in')}
          >
            Drop-in
          </button>
          <button
            type="button"
            onClick={() => setActivePage('login')}
            className={navItemClass('login')}
          >
            Login
          </button>
        </nav>
      </header>
      {authPage}
    </div>
  )
}

export default App

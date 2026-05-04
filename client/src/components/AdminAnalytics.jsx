import { useState, useMemo } from 'react'
import { fetchAdminAnalytics, ApiClientError } from '../lib/api'
import Card from './Card'
import Button from './Button'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid
} from 'recharts'

export default function AdminAnalytics({ adminConfigSecret }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const loadAnalytics = async () => {
    if (!adminConfigSecret) return
    setLoading(true)
    setError(null)
    try {
      const res = await fetchAdminAnalytics(adminConfigSecret)
      setData(res)
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load analytics.')
    } finally {
      setLoading(false)
    }
  }

  const { popularSlot, lowSlot } = useMemo(() => {
    if (!data?.charts?.occupancyByHour || data.charts.occupancyByHour.length === 0) {
      return { popularSlot: '—', lowSlot: '—' }
    }
    const sorted = [...data.charts.occupancyByHour].sort((a, b) => b.occupancy - a.occupancy)
    return {
      popularSlot: sorted[0].hour,
      lowSlot: sorted[sorted.length - 1].hour
    }
  }, [data])

  return (
    <div className="space-y-6">
      <Card className="border-white/10 bg-zinc-950 p-5">
        <h2 className="text-sm font-semibold uppercase tracking-strong text-brand-accent">
          Live Analytics Data
        </h2>
        <p className="mt-2 text-xs text-white/55">
          Uses <code className="text-white/80">ADMIN_CONFIG_SECRET</code> to fetch live metrics.
        </p>
        <div className="mt-4 flex items-end gap-3">
          <Button
            type="button"
            variant="secondary"
            className="border-white/25 py-2 text-xs text-white"
            disabled={loading || !adminConfigSecret.trim()}
            onClick={loadAnalytics}
          >
            {loading ? 'Loading…' : 'Load Analytics'}
          </Button>
        </div>
        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
      </Card>

      {data && data.metrics ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4 text-white">
            <MetricCard title="Active Members" value={data.metrics.activeMembers} />
            <MetricCard title="Avg Occupancy" value={data.metrics.averageOccupancy} />
            <MetricCard title="Cancellations" value={data.metrics.cancellations} />
            <MetricCard title="No Shows" value={data.metrics.noShows} />
            <MetricCard title="Extra Packs Sold" value={data.metrics.extraPackagesSold} />
            <MetricCard title="Drop-ins Sold" value={data.metrics.dropInsSold} />
            <MetricCard title="Failed Payments" value={data.metrics.failedPayments} />
            <MetricCard title="Popular Slot" value={popularSlot} />
            <MetricCard title="Low Occ. Slot" value={lowSlot} />
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <Card className="border-white/10 bg-zinc-950 p-5">
              <h3 className="text-xs font-semibold uppercase tracking-strong text-brand-accent mb-4">
                Bookings Per Day (Last 14 Days)
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.charts.bookingsPerDay}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                    <XAxis dataKey="date" stroke="#888" tick={{fontSize: 10}} />
                    <YAxis stroke="#888" tick={{fontSize: 10}} />
                    <Tooltip contentStyle={{ backgroundColor: '#000', borderColor: '#333' }} />
                    <Line type="monotone" dataKey="count" stroke="#FFD700" strokeWidth={2} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="border-white/10 bg-zinc-950 p-5">
              <h3 className="text-xs font-semibold uppercase tracking-strong text-brand-accent mb-4">
                Average Occupancy By Hour (%)
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.charts.occupancyByHour}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                    <XAxis dataKey="hour" stroke="#888" tick={{fontSize: 10}} />
                    <YAxis stroke="#888" tick={{fontSize: 10}} />
                    <Tooltip contentStyle={{ backgroundColor: '#000', borderColor: '#333' }} cursor={{fill: '#222'}} />
                    <Bar dataKey="occupancy" fill="#FFD700" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function MetricCard({ title, value }) {
  return (
    <Card className="border-white/10 bg-zinc-950 p-4">
      <h4 className="text-[10px] font-bold uppercase tracking-strong text-brand-accent">{title}</h4>
      <p className="mt-2 text-2xl font-medium">{value}</p>
    </Card>
  )
}

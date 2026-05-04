import { useEffect, useState } from 'react'
import { fetchAdminAuditLogs } from '../lib/api'
import Card from './Card'
import Button from './Button'

export default function AdminAuditLogs({ adminConfigSecret }) {
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [actionFilter, setActionFilter] = useState('')

  const loadLogs = async () => {
    if (!adminConfigSecret) return
    setLoading(true)
    setError(null)
    try {
      const res = await fetchAdminAuditLogs(adminConfigSecret, { 
        limit: 100, 
        actionType: actionFilter || undefined 
      })
      setLogs(res.logs)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadLogs()
  }, [adminConfigSecret])

  return (
    <Card className="border-white/10 bg-zinc-950 p-5">
      <div className="flex flex-wrap justify-between items-center mb-5 gap-3">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-strong text-brand-accent">
            System Audit Logs
          </h2>
          <p className="mt-1 text-xs text-white/55">Tracked actions across the platform.</p>
        </div>
        <div className="flex items-center gap-3">
          <select 
            className="rounded-md border border-white/15 bg-black/40 px-3 py-1.5 text-xs text-white"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
          >
            <option value="">All Actions</option>
            <option value="BOOKING_CREATED">Booking Created</option>
            <option value="BOOKING_CANCELLED">Booking Cancelled</option>
            <option value="CREDIT_ADDED">Credit Added</option>
            <option value="CREDIT_CONSUMED">Credit Consumed</option>
            <option value="CREDIT_RETURNED">Credit Returned</option>
            <option value="ADMIN_CLASS_UPDATED">Class Updated</option>
            <option value="PAYMENT_STATUS_CHANGED">Payment Status Changed</option>
          </select>
          <Button onClick={loadLogs} disabled={loading} variant="secondary" className="py-1 text-xs">
            {loading ? 'Refreshing...' : 'Refresh'}
          </Button>
        </div>
      </div>

      {error && <p className="mb-4 text-sm text-red-300">{error}</p>}

      <div className="overflow-x-auto rounded border border-white/10">
        <table className="w-full text-left text-sm text-white/80">
          <thead className="border-b border-white/10 bg-black/40 text-xs font-semibold uppercase tracking-wider text-white/50">
            <tr>
              <th className="p-3">Timestamp</th>
              <th className="p-3">User</th>
              <th className="p-3">Action</th>
              <th className="p-3 max-w-sm">Metadata</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {logs.map(log => (
              <tr key={log.id} className="hover:bg-white/5">
                <td className="p-3 whitespace-nowrap text-xs text-white/60">
                  {new Date(log.created_at).toLocaleString()}
                </td>
                <td className="p-3 text-xs">
                  {log.user_name ? (
                    <span>{log.user_name} <br/><span className="text-white/40">{log.user_email}</span></span>
                  ) : log.user_id ? (
                    <span className="font-mono text-white/40">{log.user_id.slice(0, 8)}...</span>
                  ) : (
                    <span className="text-brand-accent">System / Admin</span>
                  )}
                </td>
                <td className="p-3">
                  <span className="px-2 py-1 bg-black/40 rounded text-[10px] font-mono border border-white/10">
                    {log.action_type}
                  </span>
                </td>
                <td className="p-3 text-xs">
                  <pre className="max-w-xs overflow-auto bg-black/40 p-2 rounded border border-white/5 text-white/70">
                    {JSON.stringify(log.metadata, null, 2)}
                  </pre>
                </td>
              </tr>
            ))}
            {logs.length === 0 && !loading && (
              <tr><td colSpan="4" className="p-8 text-center text-xs text-white/40">No audit logs found matching criteria.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

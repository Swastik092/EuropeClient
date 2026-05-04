import { useState } from 'react'
import { fetchAdminExport, ApiClientError } from '../lib/api'
import Card from './Card'
import Button from './Button'

const RESOURCES = [
  { id: 'members', label: 'Members' },
  { id: 'bookings', label: 'Bookings' },
  { id: 'attendance', label: 'Attendance' },
  { id: 'payments', label: 'Payments' },
  { id: 'credits', label: 'Credits' },
]

export default function AdminExport({ adminConfigSecret }) {
  const [resource, setResource] = useState('members')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [userId, setUserId] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)

  const handleExport = async (format) => {
    if (!adminConfigSecret) {
      setError('Admin secret is required.')
      return
    }
    setLoading(true)
    setError(null)
    setSuccess(null)
    try {
      const res = await fetchAdminExport(adminConfigSecret, resource, {
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        userId: userId || undefined,
      })
      
      const data = res.data
      if (!data || data.length === 0) {
        setError('No records found for the selected criteria.')
        return
      }

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
      const filename = `${resource}_export_${timestamp}`

      if (format === 'csv') {
        exportToCSV(data, filename)
      } else if (format === 'excel') {
        exportToExcel(data, filename)
      }
      setSuccess(`Exported ${data.length} records successfully.`)
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Export failed.')
    } finally {
      setLoading(false)
    }
  }

  const exportToCSV = (data, filename) => {
    const keys = Object.keys(data[0])
    let csv = keys.join(',') + '\n'
    data.forEach((row) => {
      csv +=
        keys
          .map((k) => {
            let val = row[k] !== null && row[k] !== undefined ? String(row[k]) : ''
            val = val.replace(/"/g, '""')
            return `"${val}"`
          })
          .join(',') + '\n'
    })
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
    downloadBlob(blob, `${filename}.csv`)
  }

  const exportToExcel = (data, filename) => {
    const keys = Object.keys(data[0])
    let html = '<table><thead><tr>'
    keys.forEach((k) => {
      html += `<th>${k}</th>`
    })
    html += '</tr></thead><tbody>'
    data.forEach((row) => {
      html += '<tr>'
      keys.forEach((k) => {
        html += `<td>${row[k] !== null && row[k] !== undefined ? String(row[k]) : ''}</td>`
      })
      html += '</tr>'
    })
    html += '</tbody></table>'
    const blob = new Blob([html], { type: 'application/vnd.ms-excel' })
    downloadBlob(blob, `${filename}.xls`)
  }

  const downloadBlob = (blob, filename) => {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  return (
    <Card className="border-white/10 bg-zinc-950 p-5">
      <h2 className="text-sm font-semibold uppercase tracking-strong text-brand-accent">
        Data Export
      </h2>
      <p className="mt-2 text-xs text-white/55">
        Export raw database records. Use <code className="text-white/80">ADMIN_CONFIG_SECRET</code> for access.
      </p>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block text-xs text-white/60">
          Resource
          <select
            className="mt-1 w-full rounded-md border border-white/15 bg-black/40 px-3 py-2 text-sm text-white"
            value={resource}
            onChange={(e) => setResource(e.target.value)}
          >
            {RESOURCES.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs text-white/60">
          Start Date (optional)
          <input
            type="date"
            className="mt-1 w-full rounded-md border border-white/15 bg-black/40 px-3 py-2 text-sm text-white [color-scheme:dark]"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </label>
        <label className="block text-xs text-white/60">
          End Date (optional)
          <input
            type="date"
            className="mt-1 w-full rounded-md border border-white/15 bg-black/40 px-3 py-2 text-sm text-white [color-scheme:dark]"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </label>
        <label className="block text-xs text-white/60">
          User ID (optional)
          <input
            type="text"
            placeholder="UUID"
            className="mt-1 w-full rounded-md border border-white/15 bg-black/40 px-3 py-2 text-sm text-white"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
          />
        </label>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="secondary"
          className="border-white/25 py-2 text-xs text-white"
          disabled={loading || !adminConfigSecret.trim()}
          onClick={() => handleExport('csv')}
        >
          {loading ? 'Exporting…' : 'Export as CSV'}
        </Button>
        <Button
          type="button"
          variant="accent"
          className="py-2 text-xs"
          disabled={loading || !adminConfigSecret.trim()}
          onClick={() => handleExport('excel')}
        >
          {loading ? 'Exporting…' : 'Export for Excel'}
        </Button>
      </div>

      {error && <p className="mt-4 text-sm text-red-300">{error}</p>}
      {success && <p className="mt-4 text-sm text-green-300">{success}</p>}
    </Card>
  )
}

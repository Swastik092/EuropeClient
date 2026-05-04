import { useState } from 'react'
import { fetchAdminImport, ApiClientError } from '../lib/api'
import Card from './Card'
import Button from './Button'

const RESOURCES = [
  { id: 'members', label: 'Members' },
  { id: 'plans', label: 'Plans' },
  { id: 'credits', label: 'Credits' },
  { id: 'bookings', label: 'Bookings' },
]

export default function AdminImport({ adminConfigSecret }) {
  const [resource, setResource] = useState('members')
  const [file, setFile] = useState(null)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)

  const parseCSV = (csvText) => {
    const lines = csvText.split(/\r?\n/).filter((line) => line.trim())
    if (lines.length < 2) throw new Error('CSV must contain headers and at least one data row.')

    const splitLine = (line) => {
      const parts = []
      let curr = ''
      let inQuotes = false
      for (let i = 0; i < line.length; i++) {
        const char = line[i]
        if (char === '"' && line[i + 1] === '"') {
          curr += '"'
          i++ // skip next
        } else if (char === '"') {
          inQuotes = !inQuotes
        } else if (char === ',' && !inQuotes) {
          parts.push(curr)
          curr = ''
        } else {
          curr += char
        }
      }
      parts.push(curr)
      return parts
    }

    const headers = splitLine(lines[0]).map((h) => h.trim().toLowerCase())

    const records = []
    for (let i = 1; i < lines.length; i++) {
      const values = splitLine(lines[i])
      const record = {}
      for (let j = 0; j < headers.length; j++) {
        record[headers[j]] = values[j] ? values[j].trim() : ''
      }
      records.push(record)
    }
    return records
  }

  const handleImport = async () => {
    if (!adminConfigSecret) {
      setError('Admin secret is required.')
      return
    }
    if (!file) {
      setError('Please select a CSV file.')
      return
    }

    setLoading(true)
    setError(null)
    setResult(null)

    try {
      const text = await file.text()
      const records = parseCSV(text)

      const res = await fetchAdminImport(adminConfigSecret, resource, records)
      setResult(res.results)
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : err.message || 'Import failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card className="border-white/10 bg-zinc-950 p-5">
      <h2 className="text-sm font-semibold uppercase tracking-strong text-brand-accent">
        Data Import
      </h2>
      <p className="mt-2 text-xs text-white/55">
        Import CSV files to the database. Supports partial imports (invalid rows are skipped).
      </p>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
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
          CSV File
          <input
            type="file"
            accept=".csv"
            className="mt-1 w-full rounded-md border border-white/15 bg-black/40 px-3 py-2 text-sm text-white"
            onChange={(e) => setFile(e.target.files[0])}
          />
        </label>
      </div>

      <div className="mt-6">
        <Button
          type="button"
          variant="accent"
          className="py-2 text-xs"
          disabled={loading || !adminConfigSecret.trim() || !file}
          onClick={handleImport}
        >
          {loading ? 'Importing…' : 'Run Import'}
        </Button>
      </div>

      {error && <p className="mt-4 text-sm text-red-300">{error}</p>}

      {result && (
        <div className="mt-4 rounded border border-white/10 bg-black/30 p-3 text-sm">
          <p className="font-semibold text-green-400">Success: {result.successful} rows</p>
          <p className="font-semibold text-red-400">Failed: {result.failed} rows</p>
          {result.errors && result.errors.length > 0 && (
            <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto text-xs text-red-300">
              {result.errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Card>
  )
}

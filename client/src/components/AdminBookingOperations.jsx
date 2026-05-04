import { useState } from 'react'
import { adminCreateBooking, adminMoveBooking, adminReturnCredit } from '../lib/api'
import Card from './Card'
import Button from './Button'

export default function AdminBookingOperations({ adminConfigSecret }) {
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const [createUserId, setCreateUserId] = useState('')
  const [createClassId, setCreateClassId] = useState('')
  const [createForceWaitlist, setCreateForceWaitlist] = useState(false)
  const [createOverrideRules, setCreateOverrideRules] = useState(false)

  const [moveBookingId, setMoveBookingId] = useState('')
  const [moveClassId, setMoveClassId] = useState('')

  const [returnBookingId, setReturnBookingId] = useState('')

  const handleAction = async (actionFn) => {
    setLoading(true)
    setMessage('')
    setError('')
    try {
      await actionFn()
      setMessage('Operation successful.')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleCreate = () => handleAction(async () => {
    await adminCreateBooking(adminConfigSecret, {
      userId: createUserId,
      classId: createClassId,
      forceWaitlist: createForceWaitlist,
      overrideRules: createOverrideRules,
    })
  })

  const handleMove = () => handleAction(async () => {
    await adminMoveBooking(adminConfigSecret, { bookingId: moveBookingId, newClassId: moveClassId })
  })

  const handleReturn = () => handleAction(async () => {
    await adminReturnCredit(adminConfigSecret, { bookingId: returnBookingId })
  })

  return (
    <div className="space-y-6">
      <Card className="p-5 border-white/10 bg-zinc-950">
        <h2 className="text-sm font-semibold uppercase tracking-strong text-brand-accent mb-4">Admin Booking Overrides</h2>
        
        {message && <p className="mb-4 text-xs text-green-400 p-2 bg-green-500/10 rounded border border-green-500/20">{message}</p>}
        {error && <p className="mb-4 text-xs text-red-400 p-2 bg-red-500/10 rounded border border-red-500/20">{error}</p>}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Create Booking */}
          <div className="p-4 border border-white/10 bg-black/40 rounded-lg flex flex-col space-y-3">
            <h3 className="text-xs font-semibold text-white/80">Force Create / Waitlist</h3>
            <input 
              placeholder="User ID (UUID)" 
              value={createUserId} onChange={e => setCreateUserId(e.target.value)}
              className="w-full rounded border border-white/15 bg-transparent p-2 text-xs text-white"
            />
            <input 
              placeholder="Class ID (UUID)" 
              value={createClassId} onChange={e => setCreateClassId(e.target.value)}
              className="w-full rounded border border-white/15 bg-transparent p-2 text-xs text-white"
            />
            <label className="flex items-center space-x-2 text-xs text-white/70">
              <input type="checkbox" checked={createForceWaitlist} onChange={e => setCreateForceWaitlist(e.target.checked)} />
              <span>Force Waitlist Entry</span>
            </label>
            <label className="flex items-center space-x-2 text-xs text-white/70">
              <input type="checkbox" checked={createOverrideRules} onChange={e => setCreateOverrideRules(e.target.checked)} />
              <span>Override Booking Rules</span>
            </label>
            <div className="flex-1"></div>
            <Button onClick={handleCreate} disabled={loading} className="w-full py-1.5 text-xs">Execute Create</Button>
          </div>

          {/* Move Booking */}
          <div className="p-4 border border-white/10 bg-black/40 rounded-lg flex flex-col space-y-3">
            <h3 className="text-xs font-semibold text-white/80">Move Booking</h3>
            <input 
              placeholder="Booking ID (UUID)" 
              value={moveBookingId} onChange={e => setMoveBookingId(e.target.value)}
              className="w-full rounded border border-white/15 bg-transparent p-2 text-xs text-white"
            />
            <input 
              placeholder="New Class ID (UUID)" 
              value={moveClassId} onChange={e => setMoveClassId(e.target.value)}
              className="w-full rounded border border-white/15 bg-transparent p-2 text-xs text-white"
            />
            <div className="flex-1"></div>
            <Button onClick={handleMove} disabled={loading} className="w-full py-1.5 text-xs">Execute Move</Button>
          </div>

          {/* Return Credit */}
          <div className="p-4 border border-white/10 bg-black/40 rounded-lg flex flex-col space-y-3">
            <h3 className="text-xs font-semibold text-white/80">Manual Credit Return</h3>
            <input 
              placeholder="Booking ID (UUID)" 
              value={returnBookingId} onChange={e => setReturnBookingId(e.target.value)}
              className="w-full rounded border border-white/15 bg-transparent p-2 text-xs text-white"
            />
            <p className="text-[10px] text-white/50">Overrides cancellation policies and forcibly returns the consumed credit back to the user's wallet.</p>
            <div className="flex-1"></div>
            <Button onClick={handleReturn} disabled={loading} className="w-full py-1.5 text-xs mt-auto">Execute Return</Button>
          </div>
        </div>
      </Card>
    </div>
  )
}

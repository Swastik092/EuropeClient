import { pool } from '../config/database.js'
import { withTransaction } from '../db/transaction.js'
import { assertAdminConfigSecret } from '../utils/adminConfigAuth.js'
import { adminCreateBookingAtomic, adminMoveBookingAtomic } from '../services/bookings/adminBookingService.js'
import { adminReturnCredit } from '../services/credits/creditService.js'
import { assertUuid } from '../validators/requestValidators.js'

export async function postAdminCreateBooking(req, res, next) {
  try {
    assertAdminConfigSecret(req)
    const { userId, classId, forceWaitlist, overrideRules } = req.body
    assertUuid(userId, 'userId')
    assertUuid(classId, 'classId')
    
    const booking = await withTransaction(pool, async (client) => {
      return adminCreateBookingAtomic(client, { userId, classId, forceWaitlist, overrideRules })
    })
    
    return res.status(200).json({ booking })
  } catch (err) {
    return next(err)
  }
}

export async function postAdminMoveBooking(req, res, next) {
  try {
    assertAdminConfigSecret(req)
    const { bookingId, newClassId } = req.body
    assertUuid(bookingId, 'bookingId')
    assertUuid(newClassId, 'newClassId')
    
    const booking = await withTransaction(pool, async (client) => {
      return adminMoveBookingAtomic(client, { bookingId, newClassId })
    })
    
    return res.status(200).json({ booking })
  } catch (err) {
    return next(err)
  }
}

export async function postAdminReturnCredit(req, res, next) {
  try {
    assertAdminConfigSecret(req)
    const { bookingId } = req.body
    assertUuid(bookingId, 'bookingId')
    
    const result = await adminReturnCredit({ bookingId })
    
    return res.status(200).json({ success: true, result })
  } catch (err) {
    return next(err)
  }
}

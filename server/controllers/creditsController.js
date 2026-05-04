import { pool } from '../config/database.js'
import { assertUuid } from '../validators/requestValidators.js'
import { getMemberCreditSummary } from '../services/credits/creditSummaryService.js'

export async function getMyCreditSummary(req, res, next) {
  try {
    const userId = req.user?.userId
    if (!userId) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required.' } })
    }
    assertUuid(userId, 'userId')

    const summary = await getMemberCreditSummary(pool, userId)
    return res.status(200).json({ summary })
  } catch (err) {
    return next(err)
  }
}

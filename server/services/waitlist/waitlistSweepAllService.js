import { pool } from '../../config/database.js'
import { withTransaction } from '../../db/transaction.js'
import { WAITLIST_STATUS } from './constants.js'
import { sweepWaitlistForClass } from './waitlistAdvance.js'

/**
 * Processes waiting lists across all classes that still have pending entries.
 */
export async function sweepAllWaitingLists() {
  const result = await pool.query(
    `SELECT DISTINCT class_id::uuid AS cid FROM class_waitlist WHERE status = $1`,
    [WAITLIST_STATUS.PENDING],
  )

  const classes = []
  for (const row of result.rows) {
    const classId = row.cid
    await withTransaction(pool, async (client) => {
      await sweepWaitlistForClass(client, classId)
    })
    classes.push(String(classId))
  }

  return { classesProcessed: classes.length }
}

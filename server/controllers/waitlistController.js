import crypto from 'crypto'
import { env } from '../config/env.js'
import { confirmWaitlistEntryAsUser, declineWaitlistOffer } from '../services/waitlist/waitlistConfirmationService.js'
import { WaitlistError } from '../services/waitlist/errors.js'
import { joinWaitlistForClass } from '../services/waitlist/waitlistJoinService.js'
import { listWaitlistEntriesForMember } from '../services/waitlist/waitlistListingService.js'
import { sweepAllWaitingLists } from '../services/waitlist/waitlistSweepAllService.js'
import { assertUuid } from '../validators/requestValidators.js'

export async function getMyWaitlistEntries(req, res, next) {
  try {
    const userId = req.user?.userId
    if (!userId) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required.' } })
    }

    const entries = await listWaitlistEntriesForMember({ userId })
    return res.status(200).json({ entries })
  } catch (err) {
    return next(err)
  }
}

export async function postJoinWaitlist(req, res, next) {
  try {
    const { classId } = req.params
    assertUuid(classId, 'classId')

    const userId = req.user?.userId
    if (!userId) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required.' } })
    }

    const entry = await joinWaitlistForClass({ userId, classId })
    return res.status(201).json({ waitlist: entry })
  } catch (err) {
    return next(err)
  }
}

export async function postConfirmWaitlist(req, res, next) {
  try {
    const { entryId } = req.params
    assertUuid(entryId, 'entryId')

    const userId = req.user?.userId
    if (!userId) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required.' } })
    }

    const result = await confirmWaitlistEntryAsUser({ userId, entryId })
    return res.status(201).json(result)
  } catch (err) {
    return next(err)
  }
}

export async function postDeclineWaitlist(req, res, next) {
  try {
    const { entryId } = req.params
    assertUuid(entryId, 'entryId')

    const userId = req.user?.userId
    if (!userId) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required.' } })
    }

    const result = await declineWaitlistOffer({ userId, entryId })
    return res.status(200).json(result)
  } catch (err) {
    return next(err)
  }
}

function assertSweepSecretMatches(provided) {
  const expected = env.waitlistSweepSecret
  if (!expected) {
    throw new WaitlistError(
      'WAITLIST_SWEEP_DISABLED',
      'WAITLIST_SWEEP_SECRET is not configured on the server.',
      503,
    )
  }

  const p = typeof provided === 'string' ? provided : ''
  const a = Buffer.from(expected, 'utf8')
  const b = Buffer.from(p, 'utf8')
  if (a.length !== b.length) {
    throw new WaitlistError('WAITLIST_SWEEP_FORBIDDEN', 'Invalid sweep secret.', 401)
  }
  if (!crypto.timingSafeEqual(a, b)) {
    throw new WaitlistError('WAITLIST_SWEEP_FORBIDDEN', 'Invalid sweep secret.', 401)
  }
}

export async function postSweepAllWaitlists(req, res, next) {
  try {
    const provided =
      typeof req.headers['x-waitlist-sweep-secret'] === 'string'
        ? req.headers['x-waitlist-sweep-secret']
        : req.body?.secret

    assertSweepSecretMatches(provided)

    const summary = await sweepAllWaitingLists()
    return res.status(200).json({ ok: true, ...summary })
  } catch (err) {
    return next(err)
  }
}

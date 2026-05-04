import { listUpcomingClassesForMember } from '../services/classes/classListingService.js'

export async function getUpcomingClasses(_req, res, next) {
  try {
    const classes = await listUpcomingClassesForMember()
    return res.status(200).json({ classes })
  } catch (err) {
    return next(err)
  }
}

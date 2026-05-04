import { assertUuid } from '../validators/requestValidators.js'
import { listPublicDropInClasses } from '../services/classes/dropInClassListingService.js'
import { createDropInStripeCheckoutSession } from '../services/dropIn/dropInCheckoutService.js'

export async function getDropInClasses(_req, res, next) {
  try {
    const classes = await listPublicDropInClasses()
    return res.status(200).json({ classes })
  } catch (err) {
    return next(err)
  }
}

export async function postDropInCheckout(req, res, next) {
  try {
    const classId = req.body?.classId ?? req.body?.class_id
    if (!classId || typeof classId !== 'string') {
      return res.status(400).json({
        error: { code: 'MISSING_FIELDS', message: 'classId is required.' },
      })
    }
    assertUuid(classId, 'classId')

    const guestFullName = req.body?.guestFullName ?? req.body?.guest_full_name ?? ''
    const guestEmail = req.body?.guestEmail ?? req.body?.guest_email ?? ''
    const guestPhone = req.body?.guestPhone ?? req.body?.guest_phone ?? ''
    const termsAccepted = Boolean(req.body?.termsAccepted ?? req.body?.terms_accepted)

    const result = await createDropInStripeCheckoutSession({
      classId,
      guestFullName: String(guestFullName),
      guestEmail: String(guestEmail),
      guestPhone: String(guestPhone),
      termsAccepted,
    })

    return res.status(200).json({
      checkoutUrl: result.checkoutUrl,
      sessionId: result.sessionId,
    })
  } catch (err) {
    return next(err)
  }
}

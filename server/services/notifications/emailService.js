import { sendMail } from '../../config/mailer.js'
import {
  bookingCancellationTemplate,
  bookingConfirmationTemplate,
  paymentFailureTemplate,
  waitlistSpotAvailableTemplate,
  lowCreditsWarningTemplate,
  planExpiryReminderTemplate,
  renewalSuccessTemplate,
  classCancelledAdminTemplate,
} from './templates.js'

export async function sendBookingConfirmationEmail({ to, memberName, className, classDateTime }) {
  const template = bookingConfirmationTemplate({ memberName, className, classDateTime })
  return sendMail({ to, ...template })
}

export async function sendBookingCancellationEmail({ to, memberName, className, classDateTime }) {
  const template = bookingCancellationTemplate({ memberName, className, classDateTime })
  return sendMail({ to, ...template })
}

export async function sendPaymentFailureEmail({ to, memberName, amount, paymentDate }) {
  const template = paymentFailureTemplate({ memberName, amount, paymentDate })
  return sendMail({ to, ...template })
}

/** Manual waitlist flow: user must confirm inside the timeout window. */
export async function sendWaitlistConfirmationRequest({
  to,
  memberName,
  className,
  classDateTime,
  confirmDeadlineIso,
}) {
  const template = waitlistSpotAvailableTemplate({
    memberName,
    className,
    classDateTime,
    confirmByIso: confirmDeadlineIso,
  })
  return sendMail({ to, ...template })
}

export async function sendLowCreditsWarningEmail({ to, memberName, sessionsRemaining }) {
  const template = lowCreditsWarningTemplate({ memberName, sessionsRemaining })
  return sendMail({ to, ...template })
}

export async function sendPlanExpiryReminderEmail({ to, memberName, planName, expiryDate }) {
  const template = planExpiryReminderTemplate({ memberName, planName, expiryDate })
  return sendMail({ to, ...template })
}

export async function sendRenewalSuccessEmail({ to, memberName, planName, nextBillingDate }) {
  const template = renewalSuccessTemplate({ memberName, planName, nextBillingDate })
  return sendMail({ to, ...template })
}

export async function sendClassCancelledAdminEmail({ to, memberName, className, classDateTime }) {
  const template = classCancelledAdminTemplate({ memberName, className, classDateTime })
  return sendMail({ to, ...template })
}


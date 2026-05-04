function wrapSimpleHtml(title, bodyLines) {
  const lines = bodyLines.map((line) => `<p style="margin:0 0 10px;">${line}</p>`).join('')
  return `
    <div style="font-family:Arial,sans-serif;color:#111111;line-height:1.5;">
      <h2 style="margin:0 0 14px;color:#111111;">${title}</h2>
      ${lines}
      <p style="margin-top:20px;color:#555555;">Halterofilia Barcelona</p>
    </div>
  `
}

export function bookingConfirmationTemplate({ memberName, className, classDateTime }) {
  const subject = `Booking confirmed: ${className}`
  const text = [
    `Hi ${memberName},`,
    `Your booking is confirmed for ${className}.`,
    `Date and time: ${classDateTime}.`,
    'See you at Halterofilia Barcelona.',
  ].join('\n')

  const html = wrapSimpleHtml('Booking Confirmed', [
    `Hi ${memberName},`,
    `Your booking is confirmed for <strong>${className}</strong>.`,
    `Date and time: <strong>${classDateTime}</strong>.`,
    'See you at Halterofilia Barcelona.',
  ])

  return { subject, text, html }
}

export function bookingCancellationTemplate({ memberName, className, classDateTime }) {
  const subject = `Booking cancelled: ${className}`
  const text = [
    `Hi ${memberName},`,
    `Your booking has been cancelled for ${className}.`,
    `Original class time: ${classDateTime}.`,
    'Contact us if this was a mistake.',
  ].join('\n')

  const html = wrapSimpleHtml('Booking Cancelled', [
    `Hi ${memberName},`,
    `Your booking has been cancelled for <strong>${className}</strong>.`,
    `Original class time: <strong>${classDateTime}</strong>.`,
    'Contact us if this was a mistake.',
  ])

  return { subject, text, html }
}

export function paymentFailureTemplate({ memberName, amount, paymentDate }) {
  const subject = 'Payment failed'
  const text = [
    `Hi ${memberName},`,
    `Your payment of ${amount} on ${paymentDate} failed.`,
    'Please update your payment method to keep your plan active.',
  ].join('\n')

  const html = wrapSimpleHtml('Payment Failed', [
    `Hi ${memberName},`,
    `Your payment of <strong>${amount}</strong> on <strong>${paymentDate}</strong> failed.`,
    'Please update your payment method to keep your plan active.',
  ])

  return { subject, text, html }
}

export function waitlistSpotAvailableTemplate({ memberName, className, classDateTime, confirmByIso }) {
  const subject = `A spot opened: ${className}`
  const text = [
    `Hi ${memberName},`,
    `A place is available for ${className}.`,
    `Class time: ${classDateTime}.`,
    `Please confirm via the app before ${confirmByIso} or the next person will be offered the spot.`,
    'Halterofilia Barcelona',
  ].join('\n')

  const html = wrapSimpleHtml('Spot available — confirm to book', [
    `Hi ${memberName},`,
    `A place is available for <strong>${className}</strong>.`,
    `Class time: <strong>${classDateTime}</strong>.`,
    `Confirm in the app before <strong>${confirmByIso}</strong> or the offer will move to the next person.`,
  ])

  return { subject, text, html }
}

export function lowCreditsWarningTemplate({ memberName, sessionsRemaining }) {
  const subject = 'Low credits warning'
  const text = [
    `Hi ${memberName},`,
    `You only have ${sessionsRemaining} session(s) remaining in your account.`,
    'Please purchase a new package to continue booking classes without interruption.',
  ].join('\n')

  const html = wrapSimpleHtml('Low Credits Warning', [
    `Hi ${memberName},`,
    `You only have <strong>${sessionsRemaining}</strong> session(s) remaining in your account.`,
    'Please purchase a new package to continue booking classes without interruption.',
  ])

  return { subject, text, html }
}

export function planExpiryReminderTemplate({ memberName, planName, expiryDate }) {
  const subject = `Your plan expires soon: ${planName}`
  const text = [
    `Hi ${memberName},`,
    `Your current plan "${planName}" is set to expire on ${expiryDate}.`,
    'Please renew your membership to keep enjoying our classes.',
  ].join('\n')

  const html = wrapSimpleHtml('Plan Expiry Reminder', [
    `Hi ${memberName},`,
    `Your current plan <strong>"${planName}"</strong> is set to expire on <strong>${expiryDate}</strong>.`,
    'Please renew your membership to keep enjoying our classes.',
  ])

  return { subject, text, html }
}

export function renewalSuccessTemplate({ memberName, planName, nextBillingDate }) {
  const subject = `Plan renewed successfully: ${planName}`
  const text = [
    `Hi ${memberName},`,
    `Great news! Your plan "${planName}" has been successfully renewed.`,
    `Your next billing date is ${nextBillingDate}.`,
  ].join('\n')

  const html = wrapSimpleHtml('Plan Renewed Successfully', [
    `Hi ${memberName},`,
    `Great news! Your plan <strong>"${planName}"</strong> has been successfully renewed.`,
    `Your next billing date is <strong>${nextBillingDate}</strong>.`,
  ])

  return { subject, text, html }
}

export function classCancelledAdminTemplate({ memberName, className, classDateTime }) {
  const subject = `Class cancelled: ${className}`
  const text = [
    `Hi ${memberName},`,
    `We regret to inform you that the class "${className}" scheduled for ${classDateTime} has been cancelled by the coach.`,
    'Your credit has been returned to your account.',
  ].join('\n')

  const html = wrapSimpleHtml('Class Cancelled', [
    `Hi ${memberName},`,
    `We regret to inform you that the class <strong>"${className}"</strong> scheduled for <strong>${classDateTime}</strong> has been cancelled by the coach.`,
    'Your credit has been returned to your account.',
  ])

  return { subject, text, html }
}


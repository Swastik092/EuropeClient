import nodemailer from 'nodemailer'
import { env } from './env.js'

function hasSmtpConfig() {
  return Boolean(env.mailHost && env.mailUser && env.mailPass)
}

function createMailerTransport() {
  if (!hasSmtpConfig()) {
    return null
  }

  return nodemailer.createTransport({
    host: env.mailHost,
    port: env.mailPort,
    secure: env.mailSecure,
    auth: {
      user: env.mailUser,
      pass: env.mailPass,
    },
  })
}

const transporter = createMailerTransport()

export function isMailerEnabled() {
  return Boolean(transporter)
}

export async function sendMail({ to, subject, text, html }) {
  if (!transporter) {
    console.warn('Mailer disabled: set MAIL_HOST, MAIL_USER, and MAIL_PASS to enable email sending.')
    return { skipped: true }
  }

  return transporter.sendMail({
    from: env.mailFrom,
    to,
    subject,
    text,
    html,
  })
}

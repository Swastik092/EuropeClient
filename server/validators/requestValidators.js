const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

/**
 * @param {unknown} value
 * @param {string} field
 * @throws {Error} with code INVALID_UUID
 */
export function assertUuid(value, field = 'id') {
  if (typeof value !== 'string' || !UUID_RE.test(value)) {
    const err = new Error(`Invalid ${field}.`)
    /** @type {any} */ ;(err).code = 'INVALID_UUID'
    throw err
  }
}

/** @throws {Error} code WEAK_PASSWORD */
export function assertPasswordRules(password, fieldName = 'password') {
  if (typeof password !== 'string' || password.length < 8) {
    const err = new Error(`${fieldName} must be at least 8 characters.`)
    ;(/** @type {any} */ (err).code = 'WEAK_PASSWORD')
    throw err
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** @throws {Error} code INVALID_EMAIL */
export function assertEmail(email) {
  if (typeof email !== 'string' || !EMAIL_RE.test(email.trim())) {
    const err = new Error('Invalid email address.')
    ;(/** @type {any} */ (err).code = 'INVALID_EMAIL')
    throw err
  }
}

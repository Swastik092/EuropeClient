/** @throws {Error} code INVALID_CALENDAR_DATE */
export function assertLocalCalendarDateYYYYMMDD(value, fieldName = 'localDate') {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const err = new Error(`Invalid ${fieldName}. Use ISO date YYYY-MM-DD.`)
    /** @type {any} */ (err).code = 'INVALID_CALENDAR_DATE'
    throw err
  }
  const [y, m, d] = value.split('-').map((x) => Number.parseInt(x, 10))
  const dt = new Date(Date.UTC(y, m - 1, d))
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    const err = new Error(`Invalid ${fieldName}: not a valid calendar day.`)
    /** @type {any} */ (err).code = 'INVALID_CALENDAR_DATE'
    throw err
  }
  return value
}

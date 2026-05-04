export class BookingValidationError extends Error {
  /**
   * @param {string} code
   * @param {string} message
   * @param {number} [statusCode=400]
   * @param {unknown} [details]
   */
  constructor(code, message, statusCode = 400, details = undefined) {
    super(message)
    this.name = 'BookingValidationError'
    this.code = code
    this.statusCode = statusCode
    this.details = details
  }
}

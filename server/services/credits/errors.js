export class CreditDomainError extends Error {
  /**
   * @param {string} code
   * @param {string} message
   */
  constructor(code, message) {
    super(message)
    this.name = 'CreditDomainError'
    this.code = code
  }
}

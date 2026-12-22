/** Stable failures surfaced by the Session manager Host API. */

export class SessionManagerError extends Error {
  /**
   * @param {string} code stable machine code
   * @param {string} message human-readable explanation
   * @param {Record<string, unknown>} [details] structured, JSON-safe details
   */
  constructor(code, message, details = {}) {
    super(message)
    this.name = 'SessionManagerError'
    this.code = code
    this.details = details
  }
}

/** @param {unknown} error */
export function errorMessage(error) {
  return error instanceof Error ? error.message : String(error)
}

/**
 * Convert any thrown value into a JSON-safe API error without leaking stack traces.
 * @param {unknown} error
 */
export function apiError(error) {
  if (error instanceof SessionManagerError) {
    return { code: error.code, message: error.message, ...error.details }
  }
  return { code: 'internal', message: errorMessage(error) || 'unexpected error' }
}

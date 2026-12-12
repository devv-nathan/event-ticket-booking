/**
 * Format integer paise into a human-readable rupee string without floating-point drift.
 */
export function formatPaise(paise) {
  const safeInt = Number.isFinite(paise) ? Math.trunc(paise) : 0
  const sign = safeInt < 0 ? '-' : ''
  const abs = Math.abs(safeInt)
  const whole = Math.floor(abs / 100)
  const decimals = String(abs % 100).padStart(2, '0')
  return `${sign}₹${whole.toLocaleString('en-IN')}.${decimals}`
}

/**
 * Parse a user-typed rupee string into exact integer paise using string math only.
 * Rejects negative numbers, scientific notation, and more than 2 decimal places.
 */
export function parseRupeesToPaise(input) {
  if (typeof input !== 'string') {
    throw new Error('Price must be a text string')
  }
  const trimmed = input.trim()
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(trimmed)
  if (!match) {
    throw new Error('Enter a valid non-negative price with up to 2 decimal places')
  }
  const whole = Number(match[1])
  const frac = (match[2] ?? '').padEnd(2, '0')
  return whole * 100 + Number(frac)
}

/**
 * Convert integer paise back to an exact rupee input string without float math.
 */
export function paiseToRupeesText(paise) {
  const safeInt = Number.isFinite(paise) ? Math.max(0, Math.trunc(paise)) : 0
  const whole = Math.floor(safeInt / 100)
  const decimals = String(safeInt % 100).padStart(2, '0')
  return `${whole}.${decimals}`
}

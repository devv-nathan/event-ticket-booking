/**
 * Format a UTC ISO timestamp for local readable display.
 */
export function formatDateTime(isoString) {
  if (!isoString) return ''
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

/**
 * Convert a local <input type="datetime-local"> string to UTC ISO-8601.
 */
export function localInputToUtcIso(localValue) {
  if (!localValue) {
    throw new Error('Date and time are required')
  }
  const parsed = new Date(localValue)
  if (Number.isNaN(parsed.getTime())) {
    throw new Error('Invalid date and time')
  }
  return parsed.toISOString()
}

/**
 * Convert a UTC ISO-8601 string into YYYY-MM-DDTHH:mm local time for datetime-local inputs.
 */
export function utcIsoToLocalInput(isoString) {
  if (!isoString) return ''
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

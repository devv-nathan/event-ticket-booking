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
 * Extract structured local date/time parts for ticket-stub typographic stamps.
 */
export function formatDateParts(isoString) {
  if (!isoString) {
    return { day: '--', monthYear: '---', time: '--:--' }
  }
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) {
    return { day: '--', monthYear: '---', time: '--:--' }
  }
  const day = String(date.getDate()).padStart(2, '0')
  const month = date.toLocaleString('en-US', { month: 'short' }).toUpperCase()
  const year = date.getFullYear()
  const time = date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
  return {
    day,
    monthYear: `${month} ${year}`,
    time,
  }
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

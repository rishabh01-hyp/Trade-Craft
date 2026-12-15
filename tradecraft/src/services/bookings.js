/** Initial empty booking buckets grouped by lifecycle state. */
export const emptyBookings = { upcoming: [], pending: [], completed: [] }

/** Returns the current calendar date (`YYYY-MM-DD`) in IST (`Asia/Kolkata`). */
export function today() {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts()
  return ['year', 'month', 'day'].map((type) => parts.find((part) => part.type === type).value).join('-')
}

/**
 * Validates that a requested session slot is in the future (IST) and does not
 * collide with another active booking (excluding `ignoredId` when rescheduling).
 */
export function validateSession(bookings, date, time, ignoredId) {
  const scheduled = new Date(`${date}T${time}+05:30`)
  if (!date || !time || Number.isNaN(scheduled.getTime()) || scheduled <= new Date()) {
    return 'Choose a date and time in the future.'
  }
  const conflict = [...bookings.pending, ...bookings.upcoming].some(
    (booking) => booking.id !== ignoredId && booking.date === date && booking.time === time
  )
  return conflict ? 'You already have a session at this date and time.' : ''
}

/** Returns a new bookings state with `booking` moved into `destination` without mutating inputs. */
export function moveBooking(bookings, booking, destination) {
  const next = {}
  for (const group of Object.keys(bookings)) {
    next[group] = bookings[group].filter((item) => item.id !== booking.id)
  }
  const status = destination === 'upcoming' ? 'confirmed' : 'completed'
  next[destination] = [{ ...booking, status }, ...next[destination]]
  return next
}

/** Reads a typed time such as "10:30", "10.30" or "4 PM"; null if it isn't one. */
export function parseTimeLabel(label?: string): { hours: number; minutes: number } | null {
  const match = label?.trim().match(/^(\d{1,2})[:.]?(\d{2})?\s*(AM|PM)?$/i)
  if (!match) return null
  let hours = Number(match[1])
  const minutes = Number(match[2] ?? 0)
  const meridiem = match[3]?.toUpperCase()
  if (meridiem === 'PM' && hours < 12) hours += 12
  if (meridiem === 'AM' && hours === 12) hours = 0
  return hours < 24 && minutes < 60 ? { hours, minutes } : null
}

/** The "HH:MM" form that times are saved in. */
export function toTimeLabel(date: Date): string {
  return [date.getHours(), date.getMinutes()].map(n => String(n).padStart(2, '0')).join(':')
}

// Gestational-age and care-window math: the app's "external brain" for
// converting fuzzy pregnancy-week language into real calendar dates.
import { getDateLocale } from './i18n/dateLocale'
import { parseTimeLabel } from './timeLabel'

/** `past` is a booked appointment whose day is over but that nobody has marked done or skipped. */
export type CareStatus = 'done' | 'scheduled' | 'past' | 'actionable' | 'future' | 'missed' | 'skipped'

export type CareItem = {
  id: string
  title: string
  /** Ideal gestational window, in weeks since LMP. 11 to 13 is from 11+0 to the end of week 13 (13+6). */
  windowStartWeek: number
  windowEndWeek: number
  /** Added by the user for one date, so both ends of its window are that day. */
  custom?: boolean
  /** Days of lead time needed to book before the window closes. */
  bookingLeadDays: number
  /** Present once the user has actually booked it. */
  scheduledAt?: Date
  scheduledTimeLabel?: string
  /** Doctor name and/or clinic/location — free text, shown alongside the scheduled date. */
  location?: string
  prepNote?: string
  /** Post-visit notes/summary — what actually happened, added after the fact. */
  visitNotes?: string
  /** Set when the user tells us they'd already done this before adding it to the app. */
  done?: boolean
  /** When they told us, not when the test itself happened — informational only. */
  doneAt?: Date
  /** Set when the user explicitly dismisses a missed window without having done it. */
  skipped?: boolean
  skippedAt?: Date
}

export type ComputedCareItem = CareItem & {
  windowStart: Date
  /** The last day that still counts. */
  windowEnd: Date
  bookBy: Date
  status: CareStatus
}

const DAY_MS = 24 * 60 * 60 * 1000

/** How far ahead of a booking deadline an item is worth surfacing. */
const ACTIONABLE_HORIZON_DAYS = 30

/** Midnight, `days` after the calendar day of `date`. */
export function addDays(date: Date, days: number): Date {
  // Older custom items have week fractions that a clock change left up to an hour short of a whole day.
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + Math.floor(days + 0.05))
}

/** Whole calendar days, however long a clock change made them. */
export function daysBetween(from: Date, to: Date): number {
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  return Math.round((midnight(to) - midnight(from)) / DAY_MS)
}

function addWeeks(date: Date, weeks: number): Date {
  return addDays(date, weeks * 7)
}

export function gestationalAge(lmp: Date, today: Date) {
  const totalDays = daysBetween(lmp, today)
  return { weeks: Math.floor(totalDays / 7), days: totalDays % 7, totalDays }
}

export function computeCareItems<T extends CareItem>(items: T[], lmp: Date, today: Date): (T & Omit<ComputedCareItem, keyof CareItem>)[] {
  const dayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  return items.map(item => {
    const windowStart = addWeeks(lmp, item.windowStartWeek)
    const windowEnd = addDays(addWeeks(lmp, item.windowEndWeek), item.custom ? 0 : 6)
    const bookBy = addDays(windowEnd, -item.bookingLeadDays)

    let status: CareStatus
    if (item.done) {
      status = 'done'
    } else if (item.skipped) {
      status = 'skipped'
    } else if (item.scheduledAt) {
      status = item.scheduledAt < dayStart ? 'past' : 'scheduled'
    } else if (daysBetween(windowEnd, today) > 0) {
      // Window fully closed with nothing booked — stop nagging with a
      // "book by" date that's already in the past (see markSkipped).
      status = 'missed'
    } else {
      const daysUntilBookBy = Math.floor((bookBy.getTime() - today.getTime()) / DAY_MS)
      status = daysUntilBookBy <= ACTIONABLE_HORIZON_DAYS ? 'actionable' : 'future'
    }

    return { ...item, windowStart, windowEnd, bookBy, status }
  })
}

/** What's still ahead: a booked appointment by its date, anything else by its booking deadline. Appointments from past days are over. */
export function inOrder<T extends ComputedCareItem>(items: T[]): T[] {
  const when = (i: T) => (i.status === 'scheduled' && i.scheduledAt ? i.scheduledAt : i.bookBy).getTime()
  return items
    .filter(i => i.status === 'actionable' || i.status === 'future' || i.status === 'scheduled')
    .sort((a, b) => when(a) - when(b))
}

export function nextUp<T extends ComputedCareItem>(items: T[], today: Date): T | undefined {
  const dayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  return inOrder(items).find(i => i.status !== 'scheduled' || !i.scheduledAt || i.scheduledAt >= dayStart)
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString(getDateLocale(), { month: 'short', day: 'numeric' })
}

export function formatDateRange(start: Date, end: Date): string {
  const sameMonth = start.getMonth() === end.getMonth()
  if (sameMonth && getDateLocale() === 'he-IL') return `${start.getDate()}-${formatDate(end)}`
  const startStr = start.toLocaleDateString(getDateLocale(), { month: 'short', day: 'numeric' })
  const endStr = sameMonth
    ? end.toLocaleDateString(getDateLocale(), { day: 'numeric' })
    : end.toLocaleDateString(getDateLocale(), { month: 'short', day: 'numeric' })
  return `${startStr}–${endStr}`
}

export function formatWeekday(date: Date): string {
  return date.toLocaleDateString(getDateLocale(), { weekday: 'short', month: 'short', day: 'numeric' })
}

/** A saved time in the language's own style; older typed text that isn't a time is shown as it was. */
export function formatTimeLabel(label: string): string {
  const time = parseTimeLabel(label)
  return time ? new Date(2026, 0, 1, time.hours, time.minutes).toLocaleTimeString(getDateLocale(), { hour: 'numeric', minute: '2-digit' }) : label
}

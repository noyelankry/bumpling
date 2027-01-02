// Works out which reminders are due and when. No device or network access, so it can be checked on its own.
import { FIRST_SIZE_WEEK, LAST_SIZE_WEEK } from './babySizeWeeks'
import type { CareItem } from './pregnancy'
import { computeCareItems } from './pregnancy'
import type { Updates } from './carePlan'
import { parseTimeLabel } from './timeLabel'

export type ReminderKind = 'bookBy' | 'appointments' | 'newWeek'
export type ReminderSetting = { on: boolean; time: string }
/** `asked` is set once she answers the invitation on Today. */
export type ReminderSettings = Record<ReminderKind, ReminderSetting> & { asked: boolean }

export const DEFAULT_REMINDERS: ReminderSettings = {
  bookBy: { on: true, time: '10:00' },
  appointments: { on: true, time: '19:00' },
  newWeek: { on: false, time: '09:00' },
  asked: false,
}

/** Booking is hers to do, so a partner isn't nudged about it unless they ask. */
export const PARTNER_REMINDERS: ReminderSettings = { ...DEFAULT_REMINDERS, bookBy: { ...DEFAULT_REMINDERS.bookBy, on: false } }

export type Reminder = { id: string; at: Date; path: string; items: CareItem[] } & (
  | { kind: 'bookSoon' | 'bookTomorrow'; count: number; bookBy: Date }
  | { kind: 'visitTomorrow'; time?: string }
  | { kind: 'visitSoon'; time: string }
  | { kind: 'newWeek'; week: number }
)

const SOON_HOURS = 2
const EARLIEST_HOUR = 7
const WEEKS_AHEAD = 8
// iOS keeps at most 64 per app and silently drops the rest.
const MAX_REMINDERS = 60

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`

/** `days` after the calendar day of `date`, at a "HH:MM" time. */
function onDay(date: Date, days: number, time: string): Date {
  const [hours, minutes] = time.split(':').map(Number)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, hours, minutes)
}

/** What she wants to hear about now; null once she stopped the updates. */
export function activeSettings(saved: ReminderSettings, updates: Updates): ReminderSettings | null {
  if (updates === 'stopped') return null
  // Past the last week she never chose to stop, so visits she booked still count.
  return updates === 'on' ? saved : { ...saved, bookBy: { ...saved.bookBy, on: false }, newWeek: { ...saved.newWeek, on: false } }
}

/** Every reminder for what is still open, past ones included. */
export function allReminders(items: CareItem[], lmp: Date, settings: ReminderSettings, now: Date): Reminder[] {
  const reminders: Reminder[] = []
  const open = computeCareItems(items, lmp, now).filter(i => !['done', 'skipped', 'past', 'missed'].includes(i.status))

  if (settings.bookBy.on) {
    // Several tests can share a deadline; they share a reminder too.
    const byDay = new Map<string, typeof open>()
    for (const item of open.filter(i => i.status !== 'scheduled')) {
      byDay.set(dayKey(item.bookBy), [...(byDay.get(dayKey(item.bookBy)) ?? []), item])
    }
    for (const [day, due] of byDay) {
      const { bookBy } = due[0]
      const shared = { items: due, count: due.length, bookBy, path: due.length === 1 ? `/appointment/${due[0].id}` : '/plan' }
      reminders.push({ ...shared, id: `book-soon-${day}`, kind: 'bookSoon', at: onDay(bookBy, -7, settings.bookBy.time) })
      reminders.push({ ...shared, id: `book-tomorrow-${day}`, kind: 'bookTomorrow', at: onDay(bookBy, -1, settings.bookBy.time) })
    }
  }

  if (settings.appointments.on) {
    for (const item of open) {
      if (!item.scheduledAt) continue
      const parsed = parseTimeLabel(item.scheduledTimeLabel)
      const time = parsed ? item.scheduledTimeLabel : undefined
      const path = `/appointment/${item.id}`
      reminders.push({ items: [item], time, path, id: `visit-tomorrow-${item.id}`, kind: 'visitTomorrow', at: onDay(item.scheduledAt, -1, settings.appointments.time) })
      if (parsed && time && parsed.hours - SOON_HOURS >= EARLIEST_HOUR) {
        reminders.push({ items: [item], time, path, id: `visit-soon-${item.id}`, kind: 'visitSoon', at: onDay(item.scheduledAt, 0, `${parsed.hours - SOON_HOURS}:${parsed.minutes}`) })
      }
    }
  }

  if (settings.newWeek.on) {
    for (let week = FIRST_SIZE_WEEK; week <= LAST_SIZE_WEEK; week++) {
      reminders.push({ id: `week-${week}`, kind: 'newWeek', week, at: onDay(lmp, week * 7, settings.newWeek.time), items: [], path: `/baby-size?week=${week}` })
    }
  }

  return reminders.sort((a, b) => a.at.getTime() - b.at.getTime())
}

export function planReminders(items: CareItem[], lmp: Date, settings: ReminderSettings, now: Date): Reminder[] {
  const ahead = allReminders(items, lmp, settings, now).filter(r => r.at > now)
  const weeks = ahead.filter(r => r.kind === 'newWeek').slice(0, WEEKS_AHEAD)
  return ahead.filter(r => r.kind !== 'newWeek' || weeks.includes(r)).slice(0, MAX_REMINDERS)
}

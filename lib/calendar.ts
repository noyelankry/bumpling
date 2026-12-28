// Opens the phone's own new-event screen, filled in from an appointment. Nothing is saved until she confirms it there.
import { Platform } from 'react-native'
import * as Calendar from 'expo-calendar'
import type { TFunction } from 'i18next'
import { parseTimeLabel } from './timeLabel'

/** `message` is set only when something went wrong. */
export type CalendarResult = { ok: boolean; message: string }

const HOUR_MS = 60 * 60 * 1000

/** Without a time it's an all-day event, rather than an hour nobody chose. */
export function eventTimes(date: Date, timeLabel: string | undefined, os: string): { startDate: Date; endDate: Date; allDay: boolean } {
  const [y, m, d] = [date.getFullYear(), date.getMonth(), date.getDate()]
  const time = parseTimeLabel(timeLabel)
  if (time) {
    const startDate = new Date(y, m, d, time.hours, time.minutes)
    return { startDate, endDate: new Date(startDate.getTime() + HOUR_MS), allDay: false }
  }
  // Android calendars read all-day dates in UTC; noon UTC is the same day either way.
  const startDate = os === 'android' ? new Date(Date.UTC(y, m, d, 12)) : new Date(y, m, d)
  return { startDate, endDate: startDate, allDay: true }
}

export async function addAppointmentToCalendar(
  details: { title: string; date: Date; timeLabel?: string; location?: string; notes?: string },
  t: TFunction<'business'>
): Promise<CalendarResult> {
  if (Platform.OS === 'web') return { ok: false, message: t('calendar.webUnavailable') }

  // From iOS 17 the system screen needs no permission; Android's never did.
  if (Platform.OS === 'ios' && parseInt(Platform.Version, 10) < 17) {
    const { status } = await Calendar.requestCalendarPermissionsAsync()
    if (status !== 'granted') return { ok: false, message: t('calendar.permissionDenied') }
  }

  try {
    await Calendar.createEventInCalendarAsync({
      title: details.title,
      location: details.location,
      notes: details.notes,
      ...eventTimes(details.date, details.timeLabel, Platform.OS),
    })
    return { ok: true, message: '' }
  } catch {
    return { ok: false, message: t('calendar.couldntOpen') }
  }
}

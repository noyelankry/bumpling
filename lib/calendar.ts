// Adds a scheduled appointment to the device's native calendar.
// No web implementation exists for the underlying module beyond permission
// stubs (always denied), so this is native-only by design.
import { Platform } from 'react-native'
import * as Calendar from 'expo-calendar'
import type { TFunction } from 'i18next'
import { parseTimeLabel } from './timeLabel'

export type CalendarResult = { ok: boolean; message: string }

function combineDateAndTime(date: Date, timeLabel?: string): Date {
  const combined = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const time = parseTimeLabel(timeLabel)
  combined.setHours(time?.hours ?? 9, time?.minutes ?? 0, 0, 0)
  return combined
}

async function getWritableCalendarId(): Promise<string | null> {
  if (Platform.OS === 'ios') {
    const defaultCalendar = await Calendar.getDefaultCalendarAsync()
    return defaultCalendar.id
  }
  const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT)
  const writable = calendars.find(c => c.allowsModifications) ?? calendars[0]
  return writable?.id ?? null
}

export async function addAppointmentToCalendar(
  details: {
    title: string
    date: Date
    timeLabel?: string
    location?: string
    notes?: string
  },
  t: TFunction<'business'>
): Promise<CalendarResult> {
  if (Platform.OS === 'web') {
    return { ok: false, message: t('calendar.webUnavailable') }
  }

  const { status } = await Calendar.requestCalendarPermissionsAsync()
  if (status !== 'granted') {
    return { ok: false, message: t('calendar.permissionDenied') }
  }

  const calendarId = await getWritableCalendarId()
  if (!calendarId) {
    return { ok: false, message: t('calendar.noCalendarFound') }
  }

  const startDate = combineDateAndTime(details.date, details.timeLabel)
  const endDate = new Date(startDate.getTime() + 60 * 60 * 1000)

  await Calendar.createEventAsync(calendarId, {
    title: details.title,
    startDate,
    endDate,
    location: details.location,
    notes: details.notes,
  })

  return { ok: true, message: t('calendar.added') }
}

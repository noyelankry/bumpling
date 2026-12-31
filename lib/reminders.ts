// Reminders scheduled by the phone itself: no server, and they work offline.
import { useEffect } from 'react'
import { AppState } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Notifications from 'expo-notifications'
import i18next from './i18n'
import { currentRole, loadCareItems, loadLMP, onCarePlanChange, updatesState } from './carePlan'
import { formatDate, formatTimeLabel } from './pregnancy'
import { getPushStatus } from './pushNotifications'
import { lastUserId } from './session'
import { DEFAULT_REMINDERS, PARTNER_REMINDERS, planReminders, type Reminder, type ReminderSettings } from './reminderPlan'

export const remindersSupported = true

const settingsKey = async () => `tinyfistbump_reminders_${(await lastUserId()) ?? 'local'}`

export async function loadReminderSettings(): Promise<ReminderSettings> {
  const [saved, role] = await Promise.all([AsyncStorage.getItem(await settingsKey()), currentRole()])
  return { ...(role === 'partner' ? PARTNER_REMINDERS : DEFAULT_REMINDERS), ...(saved ? JSON.parse(saved) : {}) }
}

export async function saveReminderSettings(settings: ReminderSettings): Promise<void> {
  await AsyncStorage.setItem(await settingsKey(), JSON.stringify(settings))
  syncReminders()
}

// Test names stay out: lock screens are public.
function words(r: Reminder, forPartner: boolean): { title: string; body: string } {
  const t = i18next.getFixedT(i18next.language, 'reminders')
  // A partner's phone may not have her latest changes yet, so theirs always point back to the app.
  if (forPartner && r.kind === 'visitTomorrow') return { title: t('partner.visitTomorrowTitle'), body: r.time ? t('partner.visitBodyAt', { time: formatTimeLabel(r.time) }) : t('partner.visitBody') }
  if (forPartner && r.kind === 'visitSoon') return { title: t('partner.visitSoonTitle'), body: t('partner.visitBodyAt', { time: formatTimeLabel(r.time) }) }
  switch (r.kind) {
    case 'bookSoon': return { title: t('push.bookSoonTitle', { count: r.count }), body: t('push.bookSoonBody', { date: formatDate(r.bookBy) }) }
    case 'bookTomorrow': return { title: t('push.bookTomorrowTitle', { count: r.count }), body: t('push.bookTomorrowBody') }
    case 'visitTomorrow': return { title: t('push.visitTomorrowTitle'), body: r.time ? t('push.visitBodyAt', { time: formatTimeLabel(r.time) }) : t('push.visitBody') }
    case 'visitSoon': return { title: t('push.visitSoonTitle'), body: t('push.visitBodyAt', { time: formatTimeLabel(r.time) }) }
    case 'newWeek': return { title: t('push.newWeekTitle', { week: r.week }), body: t('push.newWeekBody') }
  }
}

async function wanted(): Promise<Reminder[] | null> {
  if (!(await lastUserId()) || !(await currentRole())) return []
  const updates = await updatesState()
  if (updates === 'stopped') return []
  const [items, lmp, saved] = await Promise.all([loadCareItems(), loadLMP(), loadReminderSettings()])
  // Past the last week she never chose to stop, so visits she booked still count.
  const settings = updates === 'on' ? saved : { ...saved, bookBy: { ...saved.bookBy, on: false }, newWeek: { ...saved.newWeek, on: false } }
  // Empty means the request failed; leave what's already scheduled.
  return items.length ? planReminders(items, lmp, settings, new Date()) : null
}

async function sync(): Promise<void> {
  if ((await getPushStatus()) !== 'granted') return
  const reminders = await wanted()
  if (!reminders) return
  const forPartner = (await currentRole()) === 'partner'
  const keep = new Set(reminders.map(r => r.id))
  const scheduled = await Notifications.getAllScheduledNotificationsAsync()
  await Promise.all(scheduled.filter(s => !keep.has(s.identifier)).map(s => Notifications.cancelScheduledNotificationAsync(s.identifier)))
  // Scheduling an existing id replaces it, so times and wording stay current.
  for (const r of reminders) {
    await Notifications.scheduleNotificationAsync({
      identifier: r.id,
      content: { ...words(r, forPartner), sound: true, data: { type: 'reminder', path: r.path } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: 'default' },
    })
  }
}

let timer: ReturnType<typeof setTimeout> | undefined
let running: Promise<void> = Promise.resolve()

export function syncRemindersNow(): Promise<void> {
  running = running.then(sync).catch(error => console.warn('Reminder sync failed', error))
  return running
}

/** Brings the phone's scheduled reminders in line with the plan. Bursts of calls run once, and never overlap. */
export function syncReminders(): void {
  clearTimeout(timer)
  timer = setTimeout(syncRemindersNow, 800)
}

export function useReminderSync(userId: string | null | undefined, language: string) {
  useEffect(() => {
    if (userId === undefined) return
    syncReminders()
    const stop = onCarePlanChange(syncReminders)
    const appState = AppState.addEventListener('change', state => { if (state === 'active') syncReminders() })
    return () => { stop(); appState.remove() }
  }, [userId, language])
}

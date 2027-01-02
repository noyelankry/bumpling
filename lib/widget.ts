// Everything the widget will show. The iPhone gets it worked out ahead; Android is redrawn by widgetTask.
import AsyncStorage from '@react-native-async-storage/async-storage'
import { Platform } from 'react-native'
import { requireOptionalNativeModule } from 'expo'
import type { WidgetView } from '../components/AndroidWidgetView'
import i18n from './i18n'
import { getDateLocale } from './i18n/dateLocale'
import { widgetLines, type WidgetLine } from './alerts'
import { babySize, FIRST_FOOT_WEEK, FIRST_SIZE_WEEK } from './babySize'
import { androidWidgetSupported, drawAndroidWidget } from './androidWidget'
import type { Entry } from './brainDump'
import { getItemTitle, LAST_WEEK, lastSeenCarePlan, refreshCareItems, refreshPregnancy, type CareItemWithCustom, type Updates } from './carePlan'
import { cravingStatus } from './cravings'
import { FIRST_FRUIT_WEEK, FIRST_WEIGHT_WEEK, fruitOfWeek } from './fruit'
import { loadReminderSettings } from './reminders'
import { loadSeenAlerts, seenAlerts } from './seenAlerts'
import { currentUserId } from './session'
import { supabase } from './supabase'
import { today } from './today'

export type WidgetSettings = { picture: 'foot' | 'fruit'; appointment: boolean; reminders: boolean }

const DEFAULTS: WidgetSettings = { picture: Platform.OS === 'android' ? 'fruit' : 'foot', appointment: false, reminders: false }
const SETTINGS_KEY = 'tinyfistbump_widget'
const CRAVINGS_KEY = 'tinyfistbump_widget_cravings'
const DUE_DAY = 280
const DAY_MS = 24 * 60 * 60 * 1000

const native = requireOptionalNativeModule<{ set(json: string | null): void }>('WidgetData')
export const widgetSupported = native !== null || androidWidgetSupported

export async function loadWidgetSettings(): Promise<WidgetSettings> {
  return { ...DEFAULTS, ...JSON.parse((await AsyncStorage.getItem(SETTINGS_KEY)) ?? '{}') }
}

export async function saveWidgetSettings(settings: WidgetSettings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
  await redrawWidget()
}

/** For changes the care plan doesn't know about: settings, and notifications just seen. */
export async function redrawWidget(): Promise<void> {
  const seen = await lastSeenCarePlan()
  if (seen) await updateWidget(seen.lmp, seen.items, seen.updates)
}

const pad = (n: number) => String(n).padStart(2, '0')

function weekContent(week: number, picture: WidgetSettings['picture']) {
  const t = i18n.getFixedT(null, 'widget')
  const tFruit = i18n.getFixedT(null, 'fruit')
  const base = { title: t('week', { week }), image: 'foot', line: '', size: '' }
  if (week < FIRST_SIZE_WEEK) return base
  const { mm, headToToeCm } = babySize(week)
  const size = headToToeCm ? tFruit('headToToe', { cm: headToToeCm }) : tFruit('headToBottom', { cm: mm / 10 })
  if (picture === 'fruit' && week >= FIRST_FRUIT_WEEK) {
    const fruit = fruitOfWeek(week)
    return { ...base, image: fruit, line: tFruit(week < FIRST_WEIGHT_WEEK ? 'length' : 'weight', { fruit: tFruit(`names.${fruit}`) }), size }
  }
  return { ...base, line: week >= FIRST_FOOT_WEEK ? t('foot', { cm: mm / 10 }) : '', size }
}

/** Never a test name: anyone can see the widget. */
function alertText(alert: WidgetLine['alert']): string {
  if (!alert) return ''
  return alert.kind === 'book' ? i18n.t('widget:book', { count: alert.count }) : i18n.t(`widget:${alert.kind}`)
}

async function alertLines(lmp: Date, items: CareItemWithCustom[], updates: Updates, settings: WidgetSettings) {
  if (!settings.reminders) return []
  const [reminders] = await Promise.all([loadReminderSettings(), loadSeenAlerts()])
  // Only reminders are in these lines, so the rest is left empty.
  const source = { items, lmp, updates, settings: reminders, entries: [], isPartner: false, bagLeft: 0 }
  return widgetLines(source, seenAlerts() ?? [], new Date()).map(({ from, alert }) => ({ from, text: alertText(alert) }))
}

export function widgetContent(lmp: Date, items: CareItemWithCustom[], settings: WidgetSettings, alerts: { from: number; text: string }[]) {
  const t = i18n.getFixedT(null, 'widget')
  const toGo = (left: number) => (left > 0 ? t('toGo', { count: left }) : t(left === 0 ? 'dueToday' : 'anyDay'))
  // Rounded, because a clock change makes a day 23 or 25 hours long.
  const dayOf = (date: Date) => Math.round((new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() - lmp.getTime()) / DAY_MS)
  return {
    lmp: `${lmp.getFullYear()}-${pad(lmp.getMonth() + 1)}-${pad(lmp.getDate())}`,
    rtl: i18n.language === 'he',
    empty: t('empty'),
    alerts,
    weeks: Array.from({ length: LAST_WEEK + 1 }, (_, week) => weekContent(week, settings.picture)),
    toGo: Array.from({ length: (LAST_WEEK + 1) * 7 }, (_, day) => toGo(DUE_DAY - day)),
    appointments: !settings.appointment ? [] : items
      .filter(item => item.scheduledAt && !item.done && !item.skipped)
      .sort((a, b) => a.scheduledAt!.getTime() - b.scheduledAt!.getTime())
      .map(item => ({
        day: dayOf(item.scheduledAt!),
        text: [item.scheduledAt!.toLocaleDateString(getDateLocale(), { month: 'short', day: 'numeric' }), item.scheduledTimeLabel, getItemTitle(item)].filter(Boolean).join(' · '),
      })),
  }
}

export async function updateWidget(lmp: Date, items: CareItemWithCustom[], updates: Updates): Promise<void> {
  const settings = await loadWidgetSettings()
  native?.set(updates === 'on' ? JSON.stringify(widgetContent(lmp, items, settings, await alertLines(lmp, items, updates, settings))) : null)
  if (androidWidgetSupported) await drawAndroidWidget(await androidView())
}

export async function clearWidget(): Promise<void> {
  native?.set(null)
  if (!androidWidgetSupported) return
  await AsyncStorage.removeItem(CRAVINGS_KEY)
  await drawAndroidWidget({ rtl: i18n.language === 'he', empty: i18n.t('widget:empty'), now: null })
}

/** What the Android widget says today, from what this phone last saw. */
export async function androidView(): Promise<WidgetView> {
  const [seen, settings, waiting] = await Promise.all([lastSeenCarePlan(), loadWidgetSettings(), AsyncStorage.getItem(CRAVINGS_KEY)])
  const base = { rtl: i18n.language === 'he', empty: i18n.t('widget:empty') }
  if (seen?.updates !== 'on') return { ...base, now: null }
  const content = widgetContent(seen.lmp, seen.items, settings, await alertLines(seen.lmp, seen.items, seen.updates, settings))
  const day = Math.min(Math.max(0, Math.floor((today().getTime() - seen.lmp.getTime()) / DAY_MS)), content.toGo.length - 1)
  const { title, image, line } = content.weeks[Math.floor(day / 7)]
  // "She has…" is written for a partner, so her own widget leaves it out.
  const count = seen.role === 'partner' ? Number(waiting) : 0
  return {
    ...base,
    now: {
      title,
      image,
      line,
      toGo: content.toGo[day],
      appointment: content.appointments.find(a => a.day >= day)?.text ?? '',
      alert: content.alerts.filter(a => a.from <= Date.now() / 1000).pop()?.text ?? '',
      cravings: count ? i18n.t('home:cravingsWaiting', { count }) : '',
      cravingsShort: count ? i18n.t('widget:cravings', { count }) : '',
    },
  }
}

async function saveWaiting(count: number): Promise<void> {
  await AsyncStorage.setItem(CRAVINGS_KEY, String(count))
}

export async function updateWidgetCravings(entries: Entry[]): Promise<void> {
  if (!androidWidgetSupported) return
  await saveWaiting(entries.filter(e => e.kind === 'craving' && cravingStatus(e) === 'waiting').length)
  await drawAndroidWidget(await androidView())
}

/** Asks the server for what may have changed while the app was closed. Resolves to whether it answered. */
export async function refreshWidgetData(): Promise<boolean> {
  if (!(await currentUserId())) return false
  const [{ count, error }] = await Promise.all([
    supabase.from('brain_dump_entries').select('id', { count: 'exact', head: true }).eq('kind', 'craving').eq('done', false).eq('on_the_way', false),
    refreshPregnancy().then(refreshCareItems),
  ])
  if (error || count === null) return false
  await saveWaiting(count)
  return true
}

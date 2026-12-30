// Everything the iPhone widget will show, worked out ahead so it stays right while the app is closed.
import AsyncStorage from '@react-native-async-storage/async-storage'
import { requireOptionalNativeModule } from 'expo'
import i18n from './i18n'
import { getDateLocale } from './i18n/dateLocale'
import { babySize, FIRST_FOOT_WEEK, FIRST_SIZE_WEEK } from './babySize'
import { getItemTitle, lastSeenCarePlan, type CareItemWithCustom } from './carePlan'
import { FIRST_FRUIT_WEEK, FIRST_WEIGHT_WEEK, fruitOfWeek } from './fruit'

export type WidgetSettings = { picture: 'foot' | 'fruit'; appointment: boolean }

const DEFAULTS: WidgetSettings = { picture: 'foot', appointment: false }
const SETTINGS_KEY = 'bumpling_widget'
const DUE_DAY = 280
const LAST_WEEK = 43
const DAY_MS = 24 * 60 * 60 * 1000

const native = requireOptionalNativeModule<{ set(json: string | null): void }>('WidgetData')
export const widgetSupported = native !== null

export async function loadWidgetSettings(): Promise<WidgetSettings> {
  return { ...DEFAULTS, ...JSON.parse((await AsyncStorage.getItem(SETTINGS_KEY)) ?? '{}') }
}

export async function saveWidgetSettings(settings: WidgetSettings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
  const seen = await lastSeenCarePlan()
  if (seen) await updateWidget(seen.lmp, seen.items)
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

export function widgetContent(lmp: Date, items: CareItemWithCustom[], settings: WidgetSettings) {
  const t = i18n.getFixedT(null, 'widget')
  const toGo = (left: number) => (left > 0 ? t('toGo', { count: left }) : t(left === 0 ? 'dueToday' : 'anyDay'))
  // Rounded, because a clock change makes a day 23 or 25 hours long.
  const dayOf = (date: Date) => Math.round((new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() - lmp.getTime()) / DAY_MS)
  return {
    lmp: `${lmp.getFullYear()}-${pad(lmp.getMonth() + 1)}-${pad(lmp.getDate())}`,
    rtl: i18n.language === 'he',
    empty: t('empty'),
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

export async function updateWidget(lmp: Date, items: CareItemWithCustom[]): Promise<void> {
  if (native) native.set(JSON.stringify(widgetContent(lmp, items, await loadWidgetSettings())))
}

export function clearWidget() {
  native?.set(null)
}

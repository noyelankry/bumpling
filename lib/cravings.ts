// Cravings are brain_dump_entries rows of kind 'craving', shown on their own tab.
import AsyncStorage from '@react-native-async-storage/async-storage'
import { supabase } from './supabase'
import { type Entry, daysSince } from './brainDump'
import { EMPTY_PARTNER, loadPartner } from './partner'
import { hasAcceptedPartner } from './partnerInvite'
import type { PenIconName } from '../components/PenIcon'
import i18next from './i18n'
import { getDateLocale } from './i18n/dateLocale'

export type CravingStatus = 'waiting' | 'on_the_way' | 'done'

export function cravingStatus(entry: Entry): CravingStatus {
  return entry.done ? 'done' : entry.onTheWay ? 'on_the_way' : 'waiting'
}

export async function setCravingStatus(id: string, status: CravingStatus): Promise<boolean> {
  const { error } = await supabase.rpc('set_craving_status', { entry_id: id, new_status: status })
  return !error
}

const NOTIFIED_KEY = 'tinyfistbump_notified_cravings'

/** Ids of cravings a partner was sent a notification about from this phone. */
export async function loadNotifiedCravings(): Promise<string[]> {
  return JSON.parse((await AsyncStorage.getItem(NOTIFIED_KEY)) ?? '[]')
}

/** Resolves to whether a notification really went out: not if the partner has craving alerts off. */
export async function notifyPartner(id: string): Promise<boolean> {
  const send = () => supabase.functions.invoke('notify-craving', { body: { entryId: id } })
  let { data, error } = await send()
  if (error) {
    // The server never announces a craving twice, so asking again is safe.
    await new Promise(resolve => setTimeout(resolve, 5000))
    ;({ data, error } = await send())
  }
  if (error || !data?.sent) return false
  await AsyncStorage.setItem(NOTIFIED_KEY, JSON.stringify([id, ...(await loadNotifiedCravings())].slice(0, 50)))
  return true
}

export type CravingPartner = { name: string; connected: boolean; notified: string[] }

let seenPartner: CravingPartner | null = null

export function lastSeenCravingPartner(): CravingPartner | null {
  return seenPartner
}

/** What the owner's "sent to your partner" card needs, loaded together so it doesn't change as it appears. */
export async function loadCravingPartner(): Promise<CravingPartner> {
  const [partner, connected, notified] = await Promise.all([loadPartner().catch(() => EMPTY_PARTNER), hasAcceptedPartner(), loadNotifiedCravings()])
  seenPartner = { name: partner.name.trim().split(/\s+/)[0], connected, notified }
  return seenPartner
}

export function clearCravingPartner(): void {
  seenPartner = null
}

/** Active ones first, newest first within each half. */
export function sortCravings(entries: Entry[]): Entry[] {
  return entries
    .filter(e => e.kind === 'craving')
    .sort((a, b) => Number(a.done) - Number(b.done) || b.createdAt.localeCompare(a.createdAt))
}

const EARLIER_AFTER_DAYS = 3

/** Done and added a while ago, so it's folded away. Nothing is deleted. */
export function isEarlier(entry: Entry): boolean {
  return entry.done && daysSince(entry.createdAt) > EARLIER_AFTER_DAYS
}

export function formatAdded(iso: string): string {
  const days = daysSince(iso)
  if (days === 0) return i18next.t('cravings:addedToday')
  if (days === 1) return i18next.t('cravings:addedYesterday')
  const date = new Date(iso).toLocaleDateString(getDateLocale(), { month: 'short', day: 'numeric' })
  return i18next.t('cravings:addedOn', { date })
}

// First match wins, so compound foods come before their ingredients.
const FOODS: [PenIconName, RegExp][] = [
  ['iceCream', /ice.?cream|gelato|sorbet|גליד/i],
  ['fries', /\bfries|chips|צ['׳]?יפס/i],
  ['pizza', /pizza|פיצה/i],
  ['burger', /burger|המבורגר/i],
  ['donut', /do(ugh)?nut|סופגני|דונאט/i],
  ['pancakes', /pancake|waffle|פנקייק|וופל/i],
  ['cake', /cake|עוגה|עוגת/i],
  ['cookie', /cookie|biscuit|עוגי/i],
  ['chocolate', /choc|brownie|שוקולד|בראוני/i],
  ['sushi', /sushi|סושי/i],
  ['noodles', /noodle|ramen|soup|נודלס|ראמן|מרק/i],
  ['noodles', /pasta|spaghetti|פסטה|ספגטי/i],
  ['taco', /taco|burrito|טאקו|בוריטו/i],
  ['pita', /falafel|פלאפל/i],
  ['pita', /shawarma|pita|hummus|שווארמה|פיתה|חומוס/i],
  ['pickle', /pickle|cucumber|חמוצים|מלפפון/i],
  ['croissant', /croissant|pastry|קרואסון|מאפה|בורקס/i],
  ['sandwich', /sandwich|toast|כריך|טוסט/i],
  ['strawberry', /strawberr|תות/i],
  ['watermelon', /watermelon|אבטיח/i],
  ['mango', /mango|מנגו/i],
  ['pineapple', /pineapple|אננס/i],
  ['banana', /banana|בננה/i],
  ['grapes', /grape|ענבים/i],
  ['apple', /\bapple|תפוח/i],
  ['orange', /orange|clementine|תפוז|קלמנטינ/i],
  ['lemon', /lemon|לימון/i],
  ['salad', /salad|סלט/i],
  ['steak', /steak|סטייק/i],
  ['chicken', /chicken|schnitzel|עוף|שניצל/i],
  ['cheese', /cheese|גבינה/i],
  ['popcorn', /popcorn|פופקורן/i],
  ['candy', /cand(y|ies)|gummy|סוכרי|גומי/i],
  ['drink', /smoothie|shake|\bcola|\bcoke|juice|soda|שייק|קולה|מיץ/i],
]

export function cravingIcon(text: string): PenIconName {
  return FOODS.find(([, pattern]) => pattern.test(text))?.[0] ?? 'iceCream'
}

const ICON_KEY = 'tinyfistbump_craving_icon'

/** Choices for the icon beside the craving field. */
export const COMPOSER_ICONS = [
  'iceCream', 'pizza', 'donut', 'strawberry', 'pickle', 'chocolate',
  'fries', 'burger', 'sushi', 'croissant', 'watermelon', 'noodles',
] as const
export type ComposerIconName = typeof COMPOSER_ICONS[number]

export async function loadComposerIcon(): Promise<ComposerIconName> {
  const saved = await AsyncStorage.getItem(ICON_KEY)
  return COMPOSER_ICONS.find(name => name === saved) ?? 'iceCream'
}

export async function saveComposerIcon(icon: ComposerIconName): Promise<void> {
  await AsyncStorage.setItem(ICON_KEY, icon)
}

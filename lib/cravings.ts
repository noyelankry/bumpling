// Cravings are brain_dump_entries rows of kind 'craving', shown on their own tab.
import AsyncStorage from '@react-native-async-storage/async-storage'
import { supabase } from './supabase'
import { type Entry, daysSince } from './brainDump'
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

/** Active ones first, newest first within each half. */
export function sortCravings(entries: Entry[]): Entry[] {
  return entries
    .filter(e => e.kind === 'craving')
    .sort((a, b) => Number(a.done) - Number(b.done) || b.createdAt.localeCompare(a.createdAt))
}

export function formatAdded(iso: string): string {
  const days = daysSince(iso)
  if (days === 0) return i18next.t('cravings:addedToday')
  if (days === 1) return i18next.t('cravings:addedYesterday')
  const date = new Date(iso).toLocaleDateString(getDateLocale(), { month: 'short', day: 'numeric' })
  return i18next.t('cravings:addedOn', { date })
}

// First match wins, so compound foods come before their ingredients.
const FOODS: [string, RegExp][] = [
  ['🍦', /ice.?cream|gelato|sorbet|גליד/i],
  ['🍟', /\bfries|chips|צ['׳]?יפס/i],
  ['🍕', /pizza|פיצה/i],
  ['🍔', /burger|המבורגר/i],
  ['🍩', /do(ugh)?nut|סופגני|דונאט/i],
  ['🍰', /cake|עוגה|עוגת/i],
  ['🍪', /cookie|biscuit|עוגי/i],
  ['🍫', /choc|brownie|שוקולד|בראוני/i],
  ['🥞', /pancake|waffle|פנקייק|וופל/i],
  ['🍣', /sushi|סושי/i],
  ['🍜', /noodle|ramen|soup|נודלס|ראמן|מרק/i],
  ['🍝', /pasta|spaghetti|פסטה|ספגטי/i],
  ['🌮', /taco|burrito|טאקו|בוריטו/i],
  ['🧆', /falafel|פלאפל/i],
  ['🥙', /shawarma|pita|hummus|שווארמה|פיתה|חומוס/i],
  ['🥒', /pickle|cucumber|חמוצים|מלפפון/i],
  ['🥐', /croissant|pastry|קרואסון|מאפה|בורקס/i],
  ['🥪', /sandwich|toast|כריך|טוסט/i],
  ['🍓', /strawberr|תות/i],
  ['🍉', /watermelon|אבטיח/i],
  ['🥭', /mango|מנגו/i],
  ['🍍', /pineapple|אננס/i],
  ['🍌', /banana|בננה/i],
  ['🍇', /grape|ענבים/i],
  ['🍎', /\bapple|תפוח/i],
  ['🍊', /orange|clementine|תפוז|קלמנטינ/i],
  ['🍋', /lemon|לימון/i],
  ['🥗', /salad|סלט/i],
  ['🥩', /steak|סטייק/i],
  ['🍗', /chicken|schnitzel|עוף|שניצל/i],
  ['🧀', /cheese|גבינה/i],
  ['🍿', /popcorn|פופקורן/i],
  ['🍬', /cand(y|ies)|gummy|סוכרי|גומי/i],
  ['🥤', /smoothie|shake|\bcola|\bcoke|juice|soda|שייק|קולה|מיץ/i],
]

export function cravingEmoji(text: string): string | undefined {
  return FOODS.find(([, pattern]) => pattern.test(text))?.[0]
}

const ICON_KEY = 'bumpling_craving_icon'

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

// Single source of truth for the pregnancy timeline, shared by Today, Plan,
// Appointment Detail and Add Item so every screen sees the same state.
import AsyncStorage from '@react-native-async-storage/async-storage'
import { confirmed, requireAccount } from './saving'
import { supabase } from './supabase'
import { currentUserId, lastUserId, orWhenOffline } from './session'
import { addDays, computeCareItems, daysBetween, gestationalAge, type CareItem } from './pregnancy'
import { today } from './today'
import { rememberPregnancy } from './phonePregnancy'
import i18next from './i18n'

// Used only until the user has entered their own LMP during onboarding.
const fallbackLMP = () => addDays(today(), -(11 * 7 + 3))

// `pregnancies.lmp_date` is a plain `date` column (a calendar day, no time
// or timezone) — toISOString()/`new Date(string)` both convert through UTC,
// which silently shifts the day in any timezone behind UTC. Serialize and
// parse using local date components instead.
export function toLocalDateString(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function fromLocalDateString(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number)
  return new Date(year, month - 1, day)
}

// Sourced from the user's prenatal care schedule (first/second/third
// trimester test chart). Window weeks are gestational weeks since LMP.
export const DEFAULT_CARE_ITEMS: CareItem[] = [
  // First trimester
  { id: 'first-ob-visit', title: 'First doctor visit', windowStartWeek: 0, windowEndWeek: 12, bookingLeadDays: 7 },
  { id: 'first-blood-tests', title: 'Blood tests', windowStartWeek: 0, windowEndWeek: 12, bookingLeadDays: 7 },
  { id: 'first-urine-tests', title: 'Urine tests', windowStartWeek: 0, windowEndWeek: 12, bookingLeadDays: 7 },
  { id: 'first-ultrasound', title: 'First ultrasound', windowStartWeek: 7, windowEndWeek: 8, bookingLeadDays: 5 },
  { id: 'genetic-screening', title: 'Genetic screening tests', windowStartWeek: 0, windowEndWeek: 13, bookingLeadDays: 7 },
  { id: 'nuchal-translucency', title: 'Nuchal translucency scan', windowStartWeek: 11, windowEndWeek: 13, bookingLeadDays: 10 },
  { id: 'first-tri-biochem', title: 'First trimester biochemical screening', windowStartWeek: 11, windowEndWeek: 13, bookingLeadDays: 10 },
  { id: 'cvs', title: 'Chorionic villus sampling (CVS)', windowStartWeek: 11, windowEndWeek: 13, bookingLeadDays: 10 },

  // Second trimester
  { id: 'early-anatomy-scan', title: 'Early anatomy scan', windowStartWeek: 14, windowEndWeek: 16, bookingLeadDays: 10 },
  { id: 'second-tri-biochem', title: 'Second trimester biochemical screening', windowStartWeek: 16, windowEndWeek: 19, bookingLeadDays: 10 },
  { id: 'amniocentesis', title: 'Amniocentesis', windowStartWeek: 16, windowEndWeek: 20, bookingLeadDays: 10 },
  { id: 'late-anatomy-scan', title: 'Late anatomy scan', windowStartWeek: 21, windowEndWeek: 24, bookingLeadDays: 10 },
  { id: 'fetal-echo', title: 'Fetal echocardiogram', windowStartWeek: 19, windowEndWeek: 25, bookingLeadDays: 10 },
  { id: 'glucose-test', title: 'Glucose tolerance test', windowStartWeek: 24, windowEndWeek: 28, bookingLeadDays: 10 },

  // Third trimester
  { id: 'pertussis-vaccine', title: 'Pertussis (Tdap) vaccine', windowStartWeek: 27, windowEndWeek: 36, bookingLeadDays: 14 },
  { id: 'third-tri-ultrasound', title: 'Third trimester ultrasound', windowStartWeek: 30, windowEndWeek: 33, bookingLeadDays: 10 },
  { id: 'gbs-culture', title: 'GBS culture (if indicated)', windowStartWeek: 35, windowEndWeek: 38, bookingLeadDays: 7 },
  { id: 'post-term-monitoring', title: 'Post-term monitoring', windowStartWeek: 40, windowEndWeek: 41, bookingLeadDays: 3 },
]

export type CareItemWithCustom = CareItem & { custom?: boolean }

const DEFAULT_CARE_ITEM_IDS = new Set(DEFAULT_CARE_ITEMS.map(i => i.id))

// Default items' titles live in lib/i18n/locales/*/carePlan.json keyed by id
// and are always resolved fresh for the active language — the `title` field
// stored on the item (set once from the English catalog) is never read for
// these, so a stale translation can't get baked into storage. Custom items
// (user-typed, `custom: true`) keep their own literal title untouched.
export function getItemTitle(item: Pick<CareItemWithCustom, 'id' | 'title' | 'custom'>): string {
  if (item.custom || !DEFAULT_CARE_ITEM_IDS.has(item.id)) return item.title
  return i18next.t(`carePlan:${item.id}`, { defaultValue: item.title })
}

type PregnancyRow = { id: string; lmp_date: string; catchup_done: boolean; booked_done: boolean; updates_off?: boolean; role: 'owner' | 'partner' }
const PREGNANCY_COLUMNS = 'id,lmp_date,catchup_done,booked_done,updates_off'

/** 'stopped' is her choice; 'over' is past the last week the app has anything to say about. */
export type Updates = 'on' | 'stopped' | 'over'
export const LAST_WEEK = 43

function updatesOf(row: PregnancyRow): Updates {
  if (row.updates_off) return 'stopped'
  return gestationalAge(fromLocalDateString(row.lmp_date), today()).weeks > LAST_WEEK ? 'over' : 'on'
}

// In-memory, session-only cache — 13 different screens independently call
// into this module on every focus, each re-fetching the same pregnancy row
// and care items, which is what the "jump from stale to real data" on every
// navigation actually was. Cleared on any write (see invalidateCache below)
// and on sign-out/account-deletion (clearCarePlanData), never persisted.
let pregnancyCache: { userId: string; row: PregnancyRow } | null = null
let seenRole: PregnancyRow['role'] | null = null
let careItemsCache: { pregnancyId: string; items: CareItemWithCustom[] } | null = null

// Screens opening together share one request; dropped on any write so an older answer can't fill the cache.
let pregnancyRequest: { userId: string; result: Promise<PregnancyRow | null> } | null = null
let careItemsRequest: { pregnancyId: string; result: Promise<CareItemWithCustom[]> } | null = null

async function invalidateCache() {
  pregnancyCache = null
  seenRole = null
  pregnancyRequest = null
  invalidateCareItemsCache()
  await Promise.all([AsyncStorage.removeItem(PREGNANCY_KEY), AsyncStorage.removeItem(CARE_ITEMS_KEY)])
}

const PREGNANCY_KEY = 'bumpling_last_pregnancy'
const CARE_ITEMS_KEY = 'bumpling_last_care_items'

// Does NOT create a pregnancy row — only saveLMP does that (the real
// onboarding moment). Resolves to the user's own pregnancy if they're an
// owner, or — if not — the one pregnancy they're an accepted partner on, so
// Today/Plan/birth-preferences work transparently for both roles through
// this single function. Mutating functions below are NOT partner-safe by
// convention — RLS has no write policies for partners on these tables, so a
// write attempt fails/no-ops server-side regardless, but the UI should not
// expose write actions to a partner in the first place (see currentRole()).
async function currentPregnancy(): Promise<PregnancyRow | null> {
  const userId = await currentUserId()
  if (!userId) return null
  if (pregnancyCache?.userId === userId) return pregnancyCache.row

  const saved = await savedPregnancy(userId)
  // With a saved copy to fall back on, retrying would only delay an offline start.
  const fetched = fetchPregnancy(userId, !saved).catch(() => saved)
  return saved ? orWhenOffline(fetched, saved) : fetched
}

// Last known row, so a signed-in user without a connection isn't sent back through onboarding.
async function savedPregnancy(userId: string): Promise<PregnancyRow | null> {
  const saved = JSON.parse((await AsyncStorage.getItem(PREGNANCY_KEY)) ?? 'null')
  if (saved?.userId !== userId) return null
  seenRole ??= saved.row.role
  return saved.row
}

function fetchPregnancy(userId: string, retry: boolean): Promise<PregnancyRow | null> {
  if (pregnancyRequest?.userId === userId) return pregnancyRequest.result
  const request = { userId, result: queryPregnancy(userId, retry) }
  pregnancyRequest = request
  request.result = request.result.then(async row => {
    if (row && pregnancyRequest === request) {
      const copy = JSON.stringify({ userId, row })
      const changed = copy !== (await AsyncStorage.getItem(PREGNANCY_KEY))
      if (pregnancyRequest !== request) return row
      pregnancyCache = { userId, row }
      seenRole = row.role
      if (row.role === 'owner') await rememberPregnancy(userId, row.id)
      if (changed) {
        await AsyncStorage.setItem(PREGNANCY_KEY, copy)
        planListeners.forEach(listener => listener())
      }
    }
    return row
  }).finally(() => { if (pregnancyRequest === request) pregnancyRequest = null })
  return request.result
}

async function queryPregnancy(userId: string, retry: boolean): Promise<PregnancyRow | null> {
  const { data: owned, error } = await supabase.from('pregnancies').select(PREGNANCY_COLUMNS).eq('user_id', userId).retry(retry).maybeSingle()
  if (error) throw error
  if (owned) return { ...owned, role: 'owner' }

  const { data: membership, error: membershipError } = await supabase
    .from('pregnancy_members')
    .select('pregnancy_id')
    .eq('user_id', userId)
    .eq('role', 'partner')
    .not('accepted_at', 'is', null)
    .limit(1)
    .retry(retry)
    .maybeSingle()
  if (membershipError) throw membershipError
  if (!membership) return null

  const { data: partnerPregnancy, error: partnerError } = await supabase
    .from('pregnancies')
    .select(PREGNANCY_COLUMNS)
    .eq('id', membership.pregnancy_id)
    .retry(retry)
    .maybeSingle()
  if (partnerError) throw partnerError
  return partnerPregnancy ? { ...partnerPregnancy, role: 'partner' } : null
}

/** Asks the server again, for what may have changed on her phone. Keeps the last answer if there is none. */
export async function refreshPregnancy(): Promise<void> {
  const userId = await currentUserId()
  if (userId) await fetchPregnancy(userId, false).catch(() => null)
}

export async function updatesState(): Promise<Updates> {
  const pregnancy = await currentPregnancy()
  return pregnancy ? updatesOf(pregnancy) : 'on'
}

/** Without waiting; null before anything has loaded. */
export function lastSeenUpdates(): Updates | null {
  return pregnancyCache && updatesOf(pregnancyCache.row)
}

/** From this phone's copy, without the network. */
export async function savedUpdates(): Promise<Updates | null> {
  const userId = await lastUserId()
  const row = userId && await savedPregnancy(userId)
  return row ? updatesOf(row) : null
}

export async function saveUpdatesOff(off: boolean): Promise<void> {
  const [pregnancy, userId] = await Promise.all([currentPregnancy(), currentUserId()])
  if (!pregnancy || !userId) return requireAccount()
  await confirmed(supabase.from('pregnancies').update({ updates_off: off }).eq('id', pregnancy.id).select('id').single())
  // Kept rather than cleared, so no screen shows the old state while it reloads.
  pregnancyRequest = null
  pregnancyCache = { userId, row: { ...pregnancy, updates_off: off } }
  await AsyncStorage.setItem(PREGNANCY_KEY, JSON.stringify(pregnancyCache))
  planListeners.forEach(listener => listener())
}

/** For other modules (birth_preferences) that need to scope their own rows to the current pregnancy. */
export async function currentPregnancyId(): Promise<string | null> {
  return (await currentPregnancy())?.id ?? null
}

/** Lets screens hide/disable write actions for a partner without a separate query. */
export async function currentRole(): Promise<'owner' | 'partner' | null> {
  return (await currentPregnancy())?.role ?? null
}

/** The role as far as this phone knows, without waiting; null before anything has loaded. */
export function lastSeenRole(): 'owner' | 'partner' | null {
  return seenRole
}

// An appointment is a calendar day. It's stored as midnight UTC, so it's the same day in every time zone.
export function dayToStored(date: Date): string {
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())).toISOString()
}

/** Older rows hold a moment in the phone's own time zone, and keep being read that way. */
export function storedToDay(stored: string): Date {
  const at = new Date(stored)
  return at.getTime() % 86400000 === 0 ? new Date(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()) : at
}

function toColumns(item: Partial<CareItemWithCustom>) {
  return {
    title: item.title,
    window_start_week: item.windowStartWeek,
    window_end_week: item.windowEndWeek,
    booking_lead_days: item.bookingLeadDays,
    scheduled_at: item.scheduledAt ? dayToStored(item.scheduledAt) : null,
    scheduled_time_label: item.scheduledTimeLabel ?? null,
    location: item.location ?? null,
    prep_note: item.prepNote ?? null,
    visit_notes: item.visitNotes ?? null,
    done: item.done ?? false,
    done_at: item.doneAt?.toISOString() ?? null,
    skipped: item.skipped ?? false,
    skipped_at: item.skippedAt?.toISOString() ?? null,
    custom: item.custom ?? false,
  }
}

type Column = keyof ReturnType<typeof toColumns>

function toRow(pregnancyId: string, userId: string, item: CareItemWithCustom) {
  return { pregnancy_id: pregnancyId, user_id: userId, id: item.id, ...toColumns(item) }
}

export function fromRow(row: Record<string, any>): CareItemWithCustom {
  return {
    id: row.id,
    title: row.title,
    windowStartWeek: row.window_start_week,
    windowEndWeek: row.window_end_week,
    bookingLeadDays: row.booking_lead_days,
    scheduledAt: row.scheduled_at ? storedToDay(row.scheduled_at) : undefined,
    scheduledTimeLabel: row.scheduled_time_label ?? undefined,
    location: row.location ?? undefined,
    prepNote: row.prep_note ?? undefined,
    visitNotes: row.visit_notes ?? undefined,
    done: row.done,
    doneAt: row.done_at ? new Date(row.done_at) : undefined,
    skipped: row.skipped,
    skippedAt: row.skipped_at ? new Date(row.skipped_at) : undefined,
    custom: row.custom,
  }
}

/** Saves only `columns`, so a change made on another phone at the same time isn't undone. */
async function saveChange(items: CareItemWithCustom[], ids: string[], changes: Partial<CareItemWithCustom>, columns: Column[]): Promise<CareItemWithCustom[]> {
  const next = items.map(i => (ids.includes(i.id) ? { ...i, ...changes } : i))
  const [pregnancy, userId] = await Promise.all([currentPregnancy(), currentUserId()])
  if (!pregnancy || !userId) {
    requireAccount()
    return next
  }
  if (!ids.length) return next
  const all = toColumns(changes)
  const { data, error } = await supabase.from('care_items')
    .update(Object.fromEntries(columns.map(column => [column, all[column]])))
    .eq('pregnancy_id', pregnancy.id).in('id', ids).select('*')
  if (error) throw error
  const saved = new Map(data.map(row => [row.id as string, fromRow(row)]))
  const missing = next.filter(i => ids.includes(i.id) && !saved.has(i.id))
  if (missing.length) await confirmed(supabase.from('care_items').upsert(missing.map(i => toRow(pregnancy.id, userId, i))))
  invalidateCareItemsCache()
  return next.map(i => saved.get(i.id) ?? i)
}

/** Forces the next loadCareItems() to refetch instead of serving the in-memory cache — used when a realtime push means the cached rows are known-stale. */
export function invalidateCareItemsCache(): void {
  careItemsCache = null
  careItemsRequest = null
  planListeners.forEach(listener => listener())
}

const planListeners = new Set<() => void>()

/** Runs `listener` after any change to the plan; returns a function that stops it. */
export function onCarePlanChange(listener: () => void): () => void {
  planListeners.add(listener)
  return () => { planListeners.delete(listener) }
}

export async function loadCareItems(): Promise<CareItemWithCustom[]> {
  const pregnancy = await currentPregnancy()
  if (!pregnancy) return DEFAULT_CARE_ITEMS
  if (careItemsCache?.pregnancyId === pregnancy.id) return careItemsCache.items
  if (careItemsRequest?.pregnancyId === pregnancy.id) return careItemsRequest.result
  const request = { pregnancyId: pregnancy.id, result: Promise.resolve<CareItemWithCustom[]>([]) }
  careItemsRequest = request
  request.result = (async () => {
    const { data, error } = await supabase.from('care_items').select('*').eq('pregnancy_id', pregnancy.id)
    const current = careItemsRequest === request
    if (current) careItemsRequest = null
    // Not the defaults: those would look like real data, and saving one would overwrite the real row.
    if (error) return []
    const items = data && data.length ? data.map(fromRow) : DEFAULT_CARE_ITEMS
    if (current) {
      careItemsCache = { pregnancyId: pregnancy.id, items }
      await AsyncStorage.setItem(CARE_ITEMS_KEY, JSON.stringify({ pregnancyId: pregnancy.id, rows: data ?? [] }))
    }
    return items
  })()
  return request.result
}

/** Refetches the plan. Returns the same array when nothing changed, so screens don't redraw for nothing. */
export async function refreshCareItems(): Promise<CareItemWithCustom[]> {
  const before = careItemsCache
  careItemsCache = null
  careItemsRequest = null
  const items = await loadCareItems()
  if (!before) return items
  if (!items.length) return before.items
  if (JSON.stringify(items) === JSON.stringify(before.items)) {
    if (careItemsCache) careItemsCache = before
    return before.items
  }
  planListeners.forEach(listener => listener())
  return items
}

export type CarePlan = { items: CareItemWithCustom[]; lmp: Date; role: 'owner' | 'partner'; updates: Updates }

/** The plan as last seen on this phone, for showing at once while the real one loads. Never save from it. */
export async function lastSeenCarePlan(): Promise<CarePlan | null> {
  const userId = await lastUserId()
  const pregnancy = userId ? await savedPregnancy(userId) : null
  const saved = JSON.parse((await AsyncStorage.getItem(CARE_ITEMS_KEY)) ?? 'null')
  if (!pregnancy || saved?.pregnancyId !== pregnancy.id) return null
  return {
    items: saved.rows.length ? saved.rows.map(fromRow) : DEFAULT_CARE_ITEMS,
    lmp: fromLocalDateString(pregnancy.lmp_date),
    role: pregnancy.role,
    updates: updatesOf(pregnancy),
  }
}

export async function loadLMP(): Promise<Date> {
  const pregnancy = await currentPregnancy()
  return pregnancy ? fromLocalDateString(pregnancy.lmp_date) : fallbackLMP()
}

/** Null if it couldn't be checked, so a lost connection is never taken for a new account. */
export async function hasLMP(): Promise<boolean | null> {
  if (await currentPregnancy()) return true
  const userId = await currentUserId()
  if (!userId) return false
  return fetchPregnancy(userId, false).then(row => row !== null, () => null)
}

export async function saveLMP(date: Date): Promise<void> {
  const userId = await currentUserId()
  if (!userId) return requireAccount()
  const existing = await currentPregnancy()
  const lmpDate = toLocalDateString(date)
  if (existing) {
    await confirmed(supabase.from('pregnancies').update({ lmp_date: lmpDate }).eq('id', existing.id).select('id').single())
    await invalidateCache()
    // An earlier try may have saved the date but not the plan.
    if (!existing.catchup_done) await seedCareItems(existing.id, userId)
    return
  }
  // First time this user has ever saved an LMP — create the pregnancy row
  // and seed the real default care items in the same step (see BACKEND.md's
  // "care items must be seeded, not lazily created" note).
  const { data: created, error } = await supabase
    .from('pregnancies')
    .insert({ user_id: userId, lmp_date: lmpDate })
    .select('id')
    .single()
  if (error) throw error
  await invalidateCache()
  await seedCareItems(created.id, userId)
}

/** Keeps the pregnancy she has now as a previous one. Nobody else sees the new one unless `share`. */
export async function startPregnancy(date: Date, share: boolean): Promise<void> {
  const [previous, userId] = await Promise.all([currentPregnancy(), currentUserId()])
  if (!previous || !userId) return requireAccount()
  await rememberPregnancy(userId, previous.id)
  const { data: id, error } = await supabase.rpc('start_new_pregnancy', { previous_id: previous.id, new_lmp: toLocalDateString(date), share })
  if (error) throw error
  await rememberPregnancy(userId, id)
  await invalidateCache()
  // If this fails, the setup page that follows adds them.
  await seedCareItems(id, userId).catch(() => {})
}

/** Adds the standard items that are missing; never touches ones already there. */
async function seedCareItems(pregnancyId: string, userId: string): Promise<void> {
  const rows = DEFAULT_CARE_ITEMS.map(item => toRow(pregnancyId, userId, item))
  await confirmed(supabase.from('care_items').upsert(rows, { ignoreDuplicates: true }))
  invalidateCareItemsCache()
}

export async function hasCompletedCatchUp(): Promise<boolean> {
  return (await currentPregnancy())?.catchup_done ?? false
}

export async function markCatchUpDone(): Promise<void> {
  const [pregnancy, userId] = await Promise.all([currentPregnancy(), currentUserId()])
  if (!pregnancy || !userId) return requireAccount()
  await seedCareItems(pregnancy.id, userId)
  await confirmed(supabase.from('pregnancies').update({ catchup_done: true }).eq('id', pregnancy.id).select('id').single())
  await invalidateCache()
}

export async function hasCompletedBooked(): Promise<boolean> {
  return (await currentPregnancy())?.booked_done ?? false
}

export async function markBookedDone(): Promise<void> {
  const pregnancy = await currentPregnancy()
  if (!pregnancy) return requireAccount()
  await confirmed(supabase.from('pregnancies').update({ booked_done: true }).eq('id', pregnancy.id).select('id').single())
  await invalidateCache()
}

// No remote data to clear (server-side, cascade-deleted on account
// deletion) — the cache is already scoped per user/pregnancy id so it can't
// leak across accounts, but clearing it here avoids holding onto a signed-out
// session's data in memory any longer than necessary.
export async function clearCarePlanData(): Promise<void> {
  await invalidateCache()
}

/** Weeks-since-LMP for a plain calendar date — lets a user-picked date slot into the same window math. */
function weeksSinceLMP(date: Date, lmp: Date): number {
  return daysBetween(lmp, date) / 7
}

export async function scheduleItem(
  items: CareItemWithCustom[],
  id: string,
  details: { title: string; date: Date; timeLabel?: string; location?: string; prepNote?: string }
): Promise<CareItemWithCustom[]> {
  const changes = { title: details.title, scheduledAt: details.date, scheduledTimeLabel: details.timeLabel, location: details.location, prepNote: details.prepNote }
  return saveChange(items, [id], changes, ['title', 'scheduled_at', 'scheduled_time_label', 'location', 'prep_note'])
}

export async function addCustomItem(
  items: CareItemWithCustom[],
  lmp: Date,
  details: { title: string; date: Date; timeLabel?: string; location?: string; prepNote?: string }
): Promise<CareItemWithCustom[]> {
  const week = weeksSinceLMP(details.date, lmp)
  const entry: CareItemWithCustom = {
    id: `custom-${Date.now()}`,
    title: details.title,
    windowStartWeek: week,
    windowEndWeek: week,
    bookingLeadDays: 0,
    scheduledAt: details.date,
    scheduledTimeLabel: details.timeLabel,
    location: details.location,
    prepNote: details.prepNote,
    custom: true,
  }
  const [pregnancy, userId] = await Promise.all([currentPregnancy(), currentUserId()])
  if (pregnancy && userId) {
    await confirmed(supabase.from('care_items').upsert(toRow(pregnancy.id, userId, entry)))
    invalidateCareItemsCache()
  } else requireAccount()
  return [...items, entry]
}

export function markDone(items: CareItemWithCustom[], id: string): Promise<CareItemWithCustom[]> {
  return markManyDone(items, [id])
}

export function markManyDone(items: CareItemWithCustom[], ids: string[]): Promise<CareItemWithCustom[]> {
  return saveChange(items, ids, { done: true, doneAt: new Date() }, ['done', 'done_at'])
}

export function unmarkDone(items: CareItemWithCustom[], id: string): Promise<CareItemWithCustom[]> {
  return saveChange(items, [id], { done: false, doneAt: undefined }, ['done', 'done_at'])
}

export function markSkipped(items: CareItemWithCustom[], id: string): Promise<CareItemWithCustom[]> {
  return markManySkipped(items, [id])
}

export function markManySkipped(items: CareItemWithCustom[], ids: string[]): Promise<CareItemWithCustom[]> {
  return saveChange(items, ids, { skipped: true, skippedAt: new Date() }, ['skipped', 'skipped_at'])
}

export function unmarkSkipped(items: CareItemWithCustom[], id: string): Promise<CareItemWithCustom[]> {
  return saveChange(items, [id], { skipped: false, skippedAt: undefined }, ['skipped', 'skipped_at'])
}

export async function removeItem(items: CareItemWithCustom[], id: string): Promise<CareItemWithCustom[]> {
  const next = items.filter(i => i.id !== id)
  const pregnancy = await currentPregnancy()
  if (pregnancy) {
    await confirmed(supabase.from('care_items').delete().eq('pregnancy_id', pregnancy.id).eq('id', id))
    invalidateCareItemsCache()
  } else requireAccount()
  return next
}

export function saveVisitNotes(items: CareItemWithCustom[], id: string, notes: string): Promise<CareItemWithCustom[]> {
  return saveChange(items, [id], { visitNotes: notes.trim() || undefined }, ['visit_notes'])
}

export { computeCareItems }

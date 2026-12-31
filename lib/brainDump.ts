// Shared brain-dump storage: free-form notes, doctor questions and cravings,
// optionally enriched with details/tags/an appointment link.
import { confirmed } from './saving'
import { supabase } from './supabase'
import { currentUserId, lastUserId } from './session'
import i18next from './i18n'
import { removeNotePhotos, setNotePhoto } from './notePhotos'

export type EntryKind = 'thought' | 'doctor' | 'craving'
export type Filter = 'all' | 'doctor' | 'personal'

export type Entry = {
  id: string
  text: string
  details?: string
  kind: EntryKind
  tags: string[]
  linkedAppointmentId?: string
  linkedAppointmentTitle?: string
  done: boolean
  onTheWay: boolean
  createdAt: string
  sharedWithPartner: boolean
}

// Stored lowercase so a saved entry survives a language
// switch — display labels are resolved through t('tag.<key>') at render.
export const SUGGESTED_TAGS = ['sleep', 'energy', 'symptoms', 'nutrition']

/** "Ask doctor" entries get their own filter; everything else is "Personal". */
export function filterGroupOf(kind: EntryKind): Filter {
  return kind === 'doctor' ? 'doctor' : 'personal'
}

export function fromRow(row: Record<string, any>): Entry {
  return {
    id: row.id,
    text: row.text,
    details: row.details ?? undefined,
    kind: row.kind,
    tags: row.tags ?? [],
    linkedAppointmentId: row.linked_appointment_id ?? undefined,
    linkedAppointmentTitle: row.linked_appointment_title ?? undefined,
    done: row.done,
    onTheWay: row.on_the_way ?? false,
    createdAt: row.created_at,
    sharedWithPartner: row.shared_with_partner ?? false,
  }
}

// Kept in memory only, so a screen can open with the entries another one already loaded.
let seenEntries: Entry[] | null = null

export function lastSeenEntries(): Entry[] | null {
  return seenEntries
}

/** Throws only when there is nothing loaded earlier to show instead. */
export async function loadEntries(): Promise<Entry[]> {
  const userId = await currentUserId()
  if (!userId) return []
  const { data, error } = await supabase.from('brain_dump_entries').select('*').order('created_at', { ascending: false })
  if (error && seenEntries) return seenEntries
  if (error) throw error
  const entries = data.map(fromRow)
  if (await lastUserId() === userId) seenEntries = entries
  return entries
}

export async function addEntry(entries: Entry[], details: {
  text: string
  kind: EntryKind
  details?: string
  tags?: string[]
  linkedAppointmentId?: string
  linkedAppointmentTitle?: string
}): Promise<Entry[]> {
  const userId = await currentUserId()
  if (!userId) return entries
  // Cravings are meant to reach the partner right away, not sit private
  // until manually shared — every other kind keeps the normal default.
  const { data } = await supabase.from('brain_dump_entries').insert({
    user_id: userId,
    text: details.text,
    details: details.details?.trim() || null,
    kind: details.kind,
    tags: details.tags ?? [],
    linked_appointment_id: details.linkedAppointmentId ?? null,
    linked_appointment_title: details.linkedAppointmentTitle ?? null,
    shared_with_partner: details.kind === 'craving',
  }).select().single()
  if (!data) return entries
  return [fromRow(data), ...entries]
}

export async function updateEntry(entries: Entry[], id: string, details: {
  text: string
  kind: EntryKind
  details?: string
  tags?: string[]
  linkedAppointmentId?: string
  linkedAppointmentTitle?: string
  sharedWithPartner?: boolean
}): Promise<Entry[]> {
  await confirmed(supabase.from('brain_dump_entries').update({
    text: details.text,
    details: details.details?.trim() || null,
    kind: details.kind,
    tags: details.tags ?? [],
    linked_appointment_id: details.linkedAppointmentId ?? null,
    linked_appointment_title: details.linkedAppointmentTitle ?? null,
    shared_with_partner: details.sharedWithPartner ?? false,
  }).eq('id', id).select('id').single())
  return entries.map(e => e.id === id ? {
    ...e,
    text: details.text,
    details: details.details?.trim() || undefined,
    kind: details.kind,
    tags: details.tags ?? [],
    linkedAppointmentId: details.linkedAppointmentId,
    linkedAppointmentTitle: details.linkedAppointmentTitle,
    sharedWithPartner: details.sharedWithPartner ?? false,
  } : e)
}

export async function toggleDone(entries: Entry[], id: string): Promise<Entry[]> {
  const entry = entries.find(e => e.id === id)
  if (!entry) return entries
  await confirmed(supabase.from('brain_dump_entries').update({ done: !entry.done }).eq('id', id).select('id').single())
  return entries.map(e => e.id === id ? { ...e, done: !e.done } : e)
}

export async function toggleSharedWithPartner(entries: Entry[], id: string): Promise<Entry[]> {
  const entry = entries.find(e => e.id === id)
  if (!entry) return entries
  await confirmed(supabase.from('brain_dump_entries').update({ shared_with_partner: !entry.sharedWithPartner }).eq('id', id).select('id').single())
  return entries.map(e => e.id === id ? { ...e, sharedWithPartner: !e.sharedWithPartner } : e)
}

export async function removeEntry(entries: Entry[], id: string): Promise<Entry[]> {
  await confirmed(supabase.from('brain_dump_entries').delete().eq('id', id))
  await setNotePhoto(id, null)
  return entries.filter(e => e.id !== id)
}

/** Permanently deletes every note of the current pregnancy. Cravings have their own tab. */
export async function deleteAllEntries(): Promise<boolean> {
  const userId = await currentUserId()
  if (!userId) return false
  const { data, error } = await supabase.from('brain_dump_entries').delete().eq('user_id', userId).neq('kind', 'craving').select('id')
  if (!error) await removeNotePhotos(data.map(row => row.id))
  return !error
}

// Runs on sign-out, so it must never delete server data.
export async function clearBrainDumpData(): Promise<void> {
  seenEntries = null
}

/** Coarse "3h ago" label for the home screen preview card. */
export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diffMs / 60000)
  if (mins < 1) return i18next.t('brainDump:justNow')
  if (mins < 60) return i18next.t('brainDump:minutesAgo', { count: mins })
  const hours = Math.floor(mins / 60)
  if (hours < 24) return i18next.t('brainDump:hoursAgo', { count: hours })
  const days = Math.floor(hours / 24)
  return i18next.t('brainDump:daysAgo', { count: days })
}

/** Whether a note contains every word searched for, in its text, details, tags or appointment. */
export function matchesSearch(entry: Entry, search: string, tagLabels: string[]): boolean {
  const all = [entry.text, entry.details, entry.linkedAppointmentTitle, ...entry.tags, ...tagLabels].join('\n').toLowerCase()
  return search.toLowerCase().split(/\s+/).every(word => all.includes(word))
}

/** Whole calendar days since a timestamp. */
export function daysSince(iso: string): number {
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  return Math.round((startOfDay(new Date()) - startOfDay(new Date(iso))) / 86400000)
}

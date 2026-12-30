// Pregnancies she kept when starting a new one. Read only, and only for her.
import { confirmed } from './saving'
import { supabase } from './supabase'
import { clearBrainDumpData, fromRow, type Entry } from './brainDump'
import { deleteBumpPhoto, loadBumpPhotos } from './bumpPhotos'
import { fromLocalDateString, fromRow as itemFromRow, startPregnancy, type CareItemWithCustom } from './carePlan'
import { clearContractionsOf, forgetSavedPartner } from './contractions'
import { clearShare } from './contractionShare'
import { clearCravingPartner } from './cravings'
import { removeNotePhotos } from './notePhotos'
import { type BirthPrefsData } from './birthPrefs'
import { getDateLocale } from './i18n/dateLocale'

export type PreviousPregnancy = {
  id: string
  lmp: Date
  /** Until she shares the current one, her partner still has what was shared here. */
  partnerCanSee: boolean
  notes: number
  cravings: number
  appointments: number
  hasPreferences: boolean
}

let seen: PreviousPregnancy[] = []

export function lastSeenPrevious(): PreviousPregnancy[] {
  return seen
}

/** Newest first. Throws if the server can't be reached. */
export async function loadPrevious(): Promise<PreviousPregnancy[]> {
  const { data, error } = await supabase.rpc('previous_pregnancies')
  if (error) throw error
  seen = (data as Record<string, any>[]).map(row => ({
    id: row.id,
    lmp: fromLocalDateString(row.lmp_date),
    partnerCanSee: row.partner_can_see,
    notes: row.notes,
    cravings: row.cravings,
    appointments: row.appointments,
    hasPreferences: row.has_preferences,
  }))
  return seen
}

export function clearPrevious(): void {
  seen = []
}

export function monthAndYear(date: Date): string {
  return date.toLocaleDateString(getDateLocale(), { month: 'long', year: 'numeric' })
}

export async function loadPreviousEntries(id: string): Promise<Entry[]> {
  const { data, error } = await supabase.rpc('previous_entries', { of_pregnancy: id })
  if (error) throw error
  return (data as Record<string, any>[]).map(fromRow)
}

/** The ones she booked or wrote about, newest first. */
export async function loadPreviousAppointments(id: string): Promise<CareItemWithCustom[]> {
  const { data, error } = await supabase.from('care_items').select('*').eq('pregnancy_id', id)
  if (error) throw error
  return data.map(itemFromRow)
    .filter(item => item.scheduledAt || item.visitNotes)
    .sort((a, b) => (b.scheduledAt?.getTime() ?? 0) - (a.scheduledAt?.getTime() ?? 0))
}

export async function loadPreviousPreferences(id: string): Promise<BirthPrefsData> {
  const { data, error } = await supabase.from('birth_preferences').select('answers,support_contacts').eq('pregnancy_id', id).maybeSingle()
  if (error) throw error
  return { answers: data?.answers ?? {}, supportContacts: data?.support_contacts ?? [] }
}

export async function startNewPregnancy(lmp: Date, share: boolean): Promise<void> {
  await startPregnancy(lmp, share)
  clearCravingPartner()
  await Promise.all([clearBrainDumpData(), clearShare(), forgetSavedPartner()])
}

export async function deletePrevious(id: string): Promise<void> {
  const entries = await loadPreviousEntries(id)
  await confirmed(supabase.rpc('delete_previous_pregnancy', { target: id }))
  seen = seen.filter(p => p.id !== id)
  // It's gone from the account now, so a leftover on the phone shouldn't look like a failure.
  await Promise.all([
    removeNotePhotos(entries.map(entry => entry.id)),
    clearContractionsOf(id),
    loadBumpPhotos(id).then(photos => Promise.all(photos.map(deleteBumpPhoto))),
  ]).catch(() => {})
}

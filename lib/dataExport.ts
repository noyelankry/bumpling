// Assembles everything in the user-owned Supabase tables into one JSON file
// and hands it to the share sheet — covers GDPR data portability / access
// requests without any server-side export endpoint.
import { Platform } from 'react-native'
import * as FileSystem from 'expo-file-system/legacy'
import * as Sharing from 'expo-sharing'
import { supabase } from './supabase'
import { currentUserId } from './session'
import { loadContractions, loadContractionPlan } from './contractions'

// RLS also lets a partner read her rows, so each table names the column that says whose they are.
const OWNER_COLUMN = {
  profiles: 'id',
  pregnancies: 'user_id',
  care_items: 'user_id',
  brain_dump_entries: 'user_id',
  craving_events: null, // RLS shows these only to the notes' owner.
  birth_preferences: 'user_id',
  checklist_items: 'user_id',
  partner_contacts: 'user_id',
  mom_contacts: 'user_id',
  consent_logs: 'user_id',
  push_tokens: 'user_id',
} as const

export type ExportResult = { ok: boolean; message?: string }

export async function exportMyData(): Promise<ExportResult> {
  try {
    const userId = await currentUserId()
    if (!userId) return { ok: false, message: 'not-signed-in' }

    const results = await Promise.all(
      Object.entries(OWNER_COLUMN).map(([table, column]) => {
        const rows = supabase.from(table).select('*')
        return column ? rows.eq(column, userId) : rows
      })
    )
    // A missing table must not look like an empty one.
    if (results.some(r => r.error)) return { ok: false, message: 'export-failed' }
    const payload: Record<string, unknown> = { exportedAt: new Date().toISOString(), userId }
    Object.keys(OWNER_COLUMN).forEach((table, i) => { payload[table] = results[i].data ?? [] })
    const { data: previous, error } = await supabase.rpc('export_previous_pregnancies')
    if (error) return { ok: false, message: 'export-failed' }
    payload.previous_pregnancies = {
      ...previous,
      contractions: await Promise.all(previous.pregnancies.map(async ({ id }: { id: string }) => ({
        pregnancy_id: id, contractions: await loadContractions(id), contraction_plan: await loadContractionPlan(id),
      }))),
    }
    payload.contractions = await loadContractions()
    payload.contraction_plan = await loadContractionPlan()
    const json = JSON.stringify(payload, null, 2)

    if (Platform.OS === 'web') {
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `tiny-fist-bump-data-export-${Date.now()}.json`
      a.click()
      URL.revokeObjectURL(url)
      return { ok: true }
    }

    const uri = `${FileSystem.cacheDirectory}tiny-fist-bump-data-export-${Date.now()}.json`
    await FileSystem.writeAsStringAsync(uri, json)
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { mimeType: 'application/json', dialogTitle: 'Your Tiny Fist Bump data' })
    }
    return { ok: true }
  } catch {
    return { ok: false, message: 'export-failed' }
  }
}

// The hospital bag, shared with her partner. The server keeps only what differs from the suggestions.
import { currentPregnancyId } from './carePlan'
import { bagItems, type BagItem, type BagSection } from './bagItems'
import { confirmed, requireAccount } from './saving'
import { supabase } from './supabase'

let seen: { pregnancyId: string; items: BagItem[] } | null = null

export function lastSeenBag(): BagItem[] | null {
  return seen?.items ?? null
}

export function clearBag(): void {
  seen = null
}

/** Throws only when there is nothing loaded earlier to show instead. */
export async function loadBag(): Promise<BagItem[]> {
  const pregnancyId = await currentPregnancyId()
  if (!pregnancyId) return bagItems([])
  const { data, error } = await supabase.from('checklist_items').select('id,section,title,status').eq('pregnancy_id', pregnancyId).eq('list', 'bag')
  if (error) {
    if (seen?.pregnancyId === pregnancyId) return seen.items
    throw error
  }
  const items = bagItems(data)
  seen = { pregnancyId, items }
  return items
}

/** Adds the item or saves its change, and leaves the rest as the other phone has it. */
export async function saveBagItem(item: BagItem): Promise<void> {
  const pregnancyId = await currentPregnancyId()
  if (!pregnancyId) return requireAccount()
  await confirmed(supabase.from('checklist_items').upsert({ pregnancy_id: pregnancyId, list: 'bag', ...item }))
}

export async function removeBagItem(id: string): Promise<void> {
  const pregnancyId = await currentPregnancyId()
  if (!pregnancyId) return requireAccount()
  await confirmed(supabase.from('checklist_items').delete().eq('pregnancy_id', pregnancyId).eq('list', 'bag').eq('id', id))
}

export function newBagItem(section: BagSection, title: string): BagItem {
  return { id: `own-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, section, title, status: 'todo' }
}

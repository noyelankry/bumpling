// Partner contact info, used to address the "share with partner" email draft on an appointment.
import { supabase } from './supabase'
import { currentUserId } from './session'

export type Partner = { name: string; email: string }

export const EMPTY_PARTNER: Partner = { name: '', email: '' }

// Keyed by user id, not just a blind cache — see profileData.ts for why
// (a cache that can only be cleared by remembering to, on every sign-out
// path, will eventually leak the previous account's data into the next one).
let partnerCache: { userId: string; data: Partner } | null = null

/** Throws if it couldn't be read, so a failure is never saved over the real details. */
export async function loadPartner(): Promise<Partner> {
  const userId = await currentUserId()
  if (!userId) return EMPTY_PARTNER
  if (partnerCache?.userId === userId) return partnerCache.data
  const { data, error } = await supabase.from('partner_contacts').select('name,email').maybeSingle()
  if (error) throw error
  const partner = data ? { name: data.name ?? '', email: data.email ?? '' } : EMPTY_PARTNER
  partnerCache = { userId, data: partner }
  return partner
}

export async function savePartner(partner: Partner): Promise<boolean> {
  const userId = await currentUserId()
  if (!userId) return false
  const { error } = await supabase.from('partner_contacts').upsert({ user_id: userId, ...partner })
  if (error) return false
  partnerCache = { userId, data: partner }
  return true
}

// Clears the in-memory cache — no remote data to clear (server-side,
// cascade-deleted on account deletion), but a signed-out session shouldn't
// hold onto it any longer than necessary.
export async function clearPartnerData(): Promise<void> {
  partnerCache = null
}

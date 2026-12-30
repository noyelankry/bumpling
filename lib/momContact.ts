// Mom's own phone number, used on the printable birth plan so the hospital can reach her.
import { supabase } from './supabase'
import { currentUserId } from './session'

// Keyed by user id, not just a blind cache — see profileData.ts for why.
let phoneCache: { userId: string; phone: string } | null = null

/** Throws if it couldn't be read, so a failure is never saved over the real number. */
export async function loadMomPhone(): Promise<string> {
  const userId = await currentUserId()
  if (!userId) return ''
  if (phoneCache?.userId === userId) return phoneCache.phone
  const { data, error } = await supabase.from('mom_contacts').select('phone').maybeSingle()
  if (error) throw error
  const phone = data?.phone ?? ''
  phoneCache = { userId, phone }
  return phone
}

export async function saveMomPhone(phone: string): Promise<boolean> {
  const userId = await currentUserId()
  if (!userId) return false
  const { error } = await supabase.from('mom_contacts').upsert({ user_id: userId, phone })
  if (error) return false
  phoneCache = { userId, phone }
  return true
}

// Clears the in-memory cache — no remote data to clear (server-side,
// cascade-deleted on account deletion), but a signed-out session shouldn't
// hold onto it any longer than necessary.
export async function clearMomContactData(): Promise<void> {
  phoneCache = null
}

// Partner invite/redeem flow. Mom shares a short code (not a deep link — no
// hosted domain/universal-link infrastructure exists for this app), the
// partner types it in during signup/sign-in to get linked via
// pregnancy_members. See BACKEND.md for the full design.
import { confirmed, requireAccount } from './saving'
import { supabase } from './supabase'
import { currentPregnancyId, currentRole } from './carePlan'
import { currentUserId } from './session'
import { setShare } from './contractionShare'

// Shared with app/_layout.tsx — while this is set, the layout's own
// auth-state-driven redirect check skips itself entirely, so it can't race
// Auth.tsx's redemption and briefly send a partner to the LMP screen before
// Auth.tsx's own navigation corrects it a moment later.
export const PARTNER_REDEEM_FLAG = 'bumpling_redeeming_invite'

export async function createInvite(email: string): Promise<{ code: string } | null> {
  const pregnancyId = await currentPregnancyId()
  const userId = await currentUserId()
  if (!pregnancyId || !userId) return null
  const { data, error } = await supabase
    .from('pregnancy_invites')
    .insert({ pregnancy_id: pregnancyId, invited_email: email, created_by: userId })
    .select('code')
    .single()
  if (error || !data) return null
  return { code: data.code }
}

export async function redeemInvite(code: string): Promise<{ ok: boolean; message?: string }> {
  const { error } = await supabase.rpc('redeem_pregnancy_invite', { invite_code: code.trim() })
  if (error) return { ok: false, message: error.message }
  return { ok: true }
}

/** Is the signed-in user an accepted partner on some pregnancy (not its owner)? Used to route into the partner view. */
export async function isPartner(): Promise<boolean> {
  const userId = await currentUserId()
  if (!userId) return false
  const { data, error } = await supabase
    .from('pregnancy_members')
    .select('pregnancy_id')
    .eq('user_id', userId)
    .eq('role', 'partner')
    .not('accepted_at', 'is', null)
    .limit(1)
    .maybeSingle()
  if (error) return (await currentRole()) === 'partner'
  return data != null
}

/** 'waiting': still linked to an earlier pregnancy, because she hasn't shared the current one. */
export type PartnerAccess = 'none' | 'waiting' | 'connected'

/** Throws if it couldn't be read: 'none' would let her change the partner without unlinking the old one. */
export async function partnerAccess(): Promise<PartnerAccess> {
  const [pregnancyId, userId] = await Promise.all([currentPregnancyId(), currentUserId()])
  if (!userId) return 'none'
  if (!pregnancyId) throw new Error('no-pregnancy')
  const { data, error } = await supabase
    .from('pregnancy_members')
    .select('pregnancy_id')
    .neq('user_id', userId)
    .eq('role', 'partner')
    .not('accepted_at', 'is', null)
  if (error) throw error
  if (!data.length) return 'none'
  return data.some(member => member.pregnancy_id === pregnancyId) ? 'connected' : 'waiting'
}

/** Her partner moves from the previous pregnancy to the current one. */
export async function sharePregnancy(): Promise<void> {
  await confirmed(supabase.rpc('share_current_pregnancy'))
}

/** Does the signed-in owner's own pregnancy already have an accepted partner? Used on Profile to swap the invite button for a "connected" state. */
export async function hasAcceptedPartner(): Promise<boolean> {
  const pregnancyId = await currentPregnancyId()
  if (!pregnancyId) return false
  const { data } = await supabase
    .from('pregnancy_members')
    .select('user_id')
    .eq('pregnancy_id', pregnancyId)
    .eq('role', 'partner')
    .not('accepted_at', 'is', null)
    .limit(1)
    .maybeSingle()
  return data != null
}

/**
 * Revokes the partner's access to every pregnancy — used when the
 * owner changes the partner contact's email (a different person) or clears
 * it. Also drops any outstanding unredeemed invite, so an old code lying
 * around in a text thread can't quietly re-grant access later.
 */
export async function removePartnerAccess(): Promise<void> {
  const pregnancyId = await currentPregnancyId()
  if (!pregnancyId) return requireAccount()
  await setShare(null)
  await confirmed(supabase.rpc('remove_partner'))
}

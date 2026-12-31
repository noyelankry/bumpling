// Partner invite/redeem flow. Mom shares a short code (not a deep link — no
// hosted domain/universal-link infrastructure exists for this app), the
// partner types it in during signup/sign-in to get linked via
// pregnancy_members. See BACKEND.md for the full design.
import { confirmed, requireAccount } from './saving'
import { supabase } from './supabase'
import { currentPregnancyId, currentRole } from './carePlan'
import { currentUserId } from './session'
import { setShare } from './contractionShare'

/** A code that wasn't used yet: the email isn't confirmed, or the connection failed. */
export const PENDING_INVITE_KEY = 'tinyfistbump_pending_invite_code'

// While a code is being used, the root layout must not route yet: it would take a new partner to the LMP screen.
let redeeming = false

export function setRedeeming(value: boolean): void {
  redeeming = value
}

export function isRedeeming(): boolean {
  return redeeming
}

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

// The root layout asks on every screen change, so an answer is reused for a while.
const PARTNER_CHECK_MS = 5 * 60_000
let partnerCheck: { userId: string; partner: boolean; at: number } | null = null

export function forgetPartnerCheck(): void {
  partnerCheck = null
}

/** 'invalid' only when the server says so; 'failed' means the code may still be good. */
export async function redeemInvite(code: string): Promise<'joined' | 'invalid' | 'failed'> {
  forgetPartnerCheck()
  const { error } = await supabase.rpc('redeem_pregnancy_invite', { invite_code: code.trim() })
  if (!error) return 'joined'
  return error.message.includes('invalid_or_expired_code') ? 'invalid' : 'failed'
}

/** Is the signed-in user an accepted partner on some pregnancy (not its owner)? Used to route into the partner view. */
export async function isPartner(): Promise<boolean> {
  const userId = await currentUserId()
  if (!userId) return false
  if (partnerCheck?.userId === userId && Date.now() - partnerCheck.at < PARTNER_CHECK_MS) return partnerCheck.partner
  const { data, error } = await supabase
    .from('pregnancy_members')
    .select('pregnancy_id')
    .eq('user_id', userId)
    .eq('role', 'partner')
    .not('accepted_at', 'is', null)
    .limit(1)
    .maybeSingle()
  if (error) return (await currentRole()) === 'partner'
  partnerCheck = { userId, partner: data != null, at: Date.now() }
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

// profiles row (full_name/username) — read by Profile and the birth-plan
// summary screen. Session-only cache, same pattern as carePlan/partner/momContact.
import { supabase } from './supabase'
import { currentUserId } from './session'
import { type Avatar, AVATAR_LINK_SECONDS, forgetAvatar, loadAvatar } from './avatar'

export type ProfileData = { full_name: string; username: string; avatar: Avatar | null }

const EMPTY: ProfileData = { full_name: '', username: '', avatar: null }

// Keyed by user id, not just a blind cache — signing out and into a
// different account must never show the previous one's cached profile.
// clearProfileCache() below is still called on sign-out as a courtesy, but
// this is the guarantee that actually prevents the leak if a future call
// site forgets to.
let profileCache: { userId: string; data: ProfileData; freshUntil: number } | null = null

// Reloaded a little before the photo's link runs out.
const freshUntil = () => Date.now() + (AVATAR_LINK_SECONDS - 300) * 1000

export async function loadProfile(): Promise<ProfileData> {
  const userId = await currentUserId()
  if (!userId) return EMPTY
  const cached = profileCache?.userId === userId ? profileCache : null
  if (cached && Date.now() < cached.freshUntil) return cached.data
  const { data, error } = await supabase.from('profiles').select('full_name,username,avatar_url').eq('id', userId).maybeSingle()
  if (error && cached) return cached.data
  const profile = data ? { full_name: data.full_name ?? '', username: data.username ?? '', avatar: await loadAvatar(data.avatar_url) } : EMPTY
  profileCache = { userId, data: profile, freshUntil: freshUntil() }
  return profile
}

export async function setCachedProfile(profile: ProfileData): Promise<void> {
  const userId = await currentUserId()
  if (!userId) return
  const sameLink = profileCache?.userId === userId && profileCache.data.avatar === profile.avatar
  profileCache = { userId, data: profile, freshUntil: sameLink ? profileCache!.freshUntil : freshUntil() }
}

export function clearProfileCache(): void {
  profileCache = null
  forgetAvatar()
}

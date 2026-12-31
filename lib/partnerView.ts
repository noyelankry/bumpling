// Brain dump is the one place a partner's view genuinely differs in *kind*,
// not just read-vs-write: Today/Plan/birth-preferences reuse the normal
// owner functions (currentPregnancy() in carePlan.ts resolves either role —
// see that file), but brain dump entries are private by default, so a
// partner only ever sees the ones mom explicitly marked shared. RLS (see
// migration 20261019120554) enforces this regardless of what gets queried
// here; this just narrows the query to match.
import { supabase } from './supabase'
import { currentUserId } from './session'
import { type EntryKind, lastSeenEntries } from './brainDump'

export type SharedNote = { id: string; text: string; createdAt: string; kind: EntryKind; photo?: { uri: string; cacheKey: string } }

/** Notes another screen already loaded, without their photos. */
export function lastSeenSharedNotes(): SharedNote[] {
  return (lastSeenEntries() ?? [])
    .filter(e => e.sharedWithPartner)
    .map(({ id, text, createdAt, kind }) => ({ id, text, createdAt, kind }))
}

export async function loadSharedNotes(): Promise<SharedNote[]> {
  const { data, error } = await supabase
    .from('brain_dump_entries')
    .select('id,text,created_at,kind,user_id')
    .eq('shared_with_partner', true)
    .order('created_at', { ascending: false })
  if (error && !lastSeenEntries()) throw error
  if (error) return lastSeenSharedNotes()
  const photos = data?.length ? await sharedPhotos(data[0].user_id) : {}
  return (data ?? []).map(row => ({ id: row.id, text: row.text, createdAt: row.created_at, kind: row.kind, photo: photos[row.id] }))
}

const PHOTO_LINK_SECONDS = 60 * 60

/** By note id. The bucket lists only photos of notes shared with this partner. */
async function sharedPhotos(ownerId: string): Promise<Record<string, SharedNote['photo']>> {
  const bucket = supabase.storage.from('note-photos')
  const { data: files } = await bucket.list(ownerId, { limit: 1000 })
  if (!files?.length) return {}
  const { data: links } = await bucket.createSignedUrls(files.map(file => `${ownerId}/${file.name}`), PHOTO_LINK_SECONDS)
  return Object.fromEntries((links ?? []).flatMap(({ path, signedUrl }) =>
    path && signedUrl ? [[path.split('/')[1].split('_')[0], { uri: signedUrl, cacheKey: path }]] : []))
}

/** Name of the pregnant user a partner is connected to, for display on their own Profile screen. */
export async function loadConnectedMomName(): Promise<string | null> {
  const userId = await currentUserId()
  if (!userId) return null

  const { data: name, error } = await supabase.rpc('connected_mom_name')
  if (!error) return name

  const { data: membership } = await supabase
    .from('pregnancy_members')
    .select('pregnancy_id')
    .eq('user_id', userId)
    .eq('role', 'partner')
    .not('accepted_at', 'is', null)
    .limit(1)
    .maybeSingle()
  if (!membership) return null

  const { data: pregnancy } = await supabase.from('pregnancies').select('user_id').eq('id', membership.pregnancy_id).maybeSingle()
  if (!pregnancy) return null

  const { data: profile } = await supabase.from('profiles').select('full_name,username').eq('id', pregnancy.user_id).maybeSingle()
  return profile?.full_name || (profile?.username ? `@${profile.username}` : null)
}

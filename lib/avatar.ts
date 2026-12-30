// Profile photos: private files at `avatars/<user id>/<time>.<ext>`, with the path kept in profiles.avatar_url.
import * as ImagePicker from 'expo-image-picker'
import { supabase } from './supabase'
import { currentUserId } from './session'

export type UploadAvatarResult = { ok: boolean; avatarUrl?: string; message?: string }

export const AVATAR_LINK_SECONDS = 60 * 60

const bucket = () => supabase.storage.from('avatars')

/** A temporary link to the photo, or null if there is none or it can't be reached. */
export async function avatarLink(stored: string | null): Promise<string | null> {
  // Older rows hold a full address instead of a path.
  const path = stored?.split('/avatars/').pop()
  if (!path) return null
  const { data } = await bucket().createSignedUrl(path, AVATAR_LINK_SECONDS)
  return data?.signedUrl ?? null
}

// Folders come back without an id; early photos picked in a browser ended up inside some.
async function filesIn(folder: string): Promise<string[]> {
  const { data, error } = await bucket().list(folder, { limit: 1000 })
  if (error) throw error
  const found = await Promise.all(data.map(entry => (entry.id ? [`${folder}/${entry.name}`] : filesIn(`${folder}/${entry.name}`))))
  return found.flat()
}

/** Deletes the signed-in user's profile photos, except `keep`. Throws if it couldn't. */
export async function deleteAvatars(keep?: string): Promise<void> {
  const userId = await currentUserId()
  if (!userId) throw new Error('not-signed-in')
  const old = (await filesIn(userId)).filter(path => path !== keep)
  if (!old.length) return
  const { error } = await bucket().remove(old)
  if (error) throw error
}

export async function uploadAvatar(): Promise<UploadAvatarResult> {
  const userId = await currentUserId()
  if (!userId) return { ok: false }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.7,
  })
  if (result.canceled || !result.assets?.[0]?.uri) return { ok: false }

  try {
    const image = result.assets[0]
    const contentType = image.mimeType ?? 'image/jpeg'
    const path = `${userId}/${Date.now()}.${contentType.split('/')[1]}`
    const arraybuffer = await fetch(image.uri).then(res => res.arrayBuffer())

    const { error: uploadError } = await bucket().upload(path, arraybuffer, { contentType })
    if (uploadError) return { ok: false, message: uploadError.message }

    const { error: updateError } = await supabase.from('profiles').update({ avatar_url: path }).eq('id', userId).select('id').single()
    if (updateError) {
      await bucket().remove([path])
      return { ok: false, message: updateError.message }
    }

    // Anything left behind by a failure here goes with the next change or the account.
    await deleteAvatars(path).catch(() => {})
    return { ok: true, avatarUrl: (await avatarLink(path)) ?? image.uri }
  } catch (err: any) {
    return { ok: false, message: err?.message }
  }
}

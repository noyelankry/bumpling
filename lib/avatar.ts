// Profile photos: private files at `avatars/<user id>/<time>.<ext>`, with the path kept in profiles.avatar_url.
import { Image } from 'expo-image'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'
import { supabase } from './supabase'
import { currentUserId } from './session'

/** Links change every time, so the phone keeps the photo under its path. */
export type Avatar = { uri: string; cacheKey: string }
export type UploadAvatarResult = { ok: boolean; avatar?: Avatar; message?: string }

export const AVATAR_LINK_SECONDS = 60 * 60
const SIZE = 480

const bucket = () => supabase.storage.from('avatars')

/** The copy on this phone or a temporary link, or null if there is no photo or it can't be reached. */
export async function loadAvatar(stored: string | null): Promise<Avatar | null> {
  // Older rows hold a full address instead of a path.
  const path = stored?.split('/avatars/').pop()
  if (!path) return null
  const kept = await Image.getCachePathAsync(path).catch(() => null)
  if (kept) return { uri: kept.startsWith('file:') ? kept : `file://${kept}`, cacheKey: path }
  const { data } = await bucket().createSignedUrl(path, AVATAR_LINK_SECONDS)
  return data ? { uri: data.signedUrl, cacheKey: path } : null
}

export function forgetAvatar(): void {
  Image.clearMemoryCache().catch(() => {})
  Image.clearDiskCache().catch(() => {})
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
    const small = await ImageManipulator.manipulate(result.assets[0].uri).resize({ width: SIZE }).renderAsync()
    const image = await small.saveAsync({ compress: 0.8, format: SaveFormat.JPEG })
    const contentType = 'image/jpeg'
    const path = `${userId}/${Date.now()}.jpg`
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
    return { ok: true, avatar: { uri: image.uri, cacheKey: path } }
  } catch (err: any) {
    return { ok: false, message: err?.message }
  }
}

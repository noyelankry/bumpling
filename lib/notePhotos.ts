// One optional photo per brain dump note. They live only on this phone; each file is named after its note.
import * as FileSystem from 'expo-file-system/legacy'
import * as ImagePicker from 'expo-image-picker'
import { lastUserId } from './session'
import { bumpPhotosSupported, encodePhoto, type PhotoSource } from './bumpPhotos'

export const notePhotosSupported = bumpPhotosSupported

const folder = async () => `${FileSystem.documentDirectory}note-photos/${(await lastUserId()) ?? 'local'}/`

async function filesByNote(dir: string): Promise<[string, string][]> {
  if (!notePhotosSupported || !(await FileSystem.getInfoAsync(dir)).exists) return []
  return (await FileSystem.readDirectoryAsync(dir)).flatMap(name => {
    const id = name.match(/^(.+)_\d+\.jpg$/)?.[1]
    return id ? [[id, dir + name] as [string, string]] : []
  })
}

/** Photo address by note id. */
export async function loadNotePhotos(): Promise<Record<string, string>> {
  return Object.fromEntries(await filesByNote(await folder()))
}

/** Saves, replaces or (with null) removes a note's photo. */
export async function setNotePhoto(noteId: string, source: PhotoSource | null): Promise<void> {
  if (!notePhotosSupported) return
  const dir = await folder()
  const old = (await filesByNote(dir)).filter(([id]) => id === noteId)
  if (source) {
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true })
    // A new name each time, so a replaced photo isn't shown from the image cache.
    await FileSystem.moveAsync({ from: await encodePhoto(source), to: `${dir}${noteId}_${Date.now()}.jpg` })
  }
  for (const [, uri] of old) await FileSystem.deleteAsync(uri, { idempotent: true })
}

export async function clearNotePhotos(): Promise<void> {
  if (notePhotosSupported) await FileSystem.deleteAsync(await folder(), { idempotent: true })
}

/** Null when she backs out; 'denied' when the camera isn't allowed. */
export async function pickNotePhoto(from: 'camera' | 'library'): Promise<PhotoSource | null | 'denied'> {
  if (from === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return 'denied'
  const open = from === 'camera' ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync
  const result = await open({ mediaTypes: ['images'], quality: 1 })
  return result.canceled ? null : result.assets[0]
}

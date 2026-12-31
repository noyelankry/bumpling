// One optional photo per brain dump note, always kept on this phone. `<note id>_<time>.jpg` is its name here and in the optional backup.
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as FileSystem from 'expo-file-system/legacy'
import * as ImagePicker from 'expo-image-picker'
import { supabase } from './supabase'
import { currentUserId, lastUserId } from './session'
import { bumpPhotosSupported, encodePhoto, type PhotoSource } from './bumpPhotos'

export const notePhotosSupported = bumpPhotosSupported

const PAGE = 100
const bucket = () => supabase.storage.from('note-photos')
const folder = async () => `${FileSystem.documentDirectory}note-photos/${(await lastUserId()) ?? 'local'}/`
const noteIdOf = (name: string) => name.match(/^(.+)_\d+\.jpg$/)?.[1]

/** `synced`: names known to be in the backup. `removed`: names still to delete from it. */
type BackupState = { on: boolean; synced: string[]; removed: string[] }

const stateKey = async () => `tinyfistbump_note_photo_backup_${(await lastUserId()) ?? 'local'}`

async function backupState(): Promise<BackupState> {
  return { on: false, synced: [], removed: [], ...JSON.parse((await AsyncStorage.getItem(await stateKey())) ?? '{}') }
}

let lastSave: Promise<void> = Promise.resolve()

/** One at a time, so a photo removed during a sync isn't forgotten. */
function saveBackupState(change: (now: BackupState) => Partial<BackupState>): Promise<void> {
  const save = lastSave.then(async () => {
    const now = await backupState()
    await AsyncStorage.setItem(await stateKey(), JSON.stringify({ ...now, ...change(now) }))
  })
  lastSave = save.catch(() => {})
  return save
}

async function localNames(dir: string): Promise<string[]> {
  if (!notePhotosSupported || !(await FileSystem.getInfoAsync(dir)).exists) return []
  return (await FileSystem.readDirectoryAsync(dir)).filter(noteIdOf)
}

/** Photo address by note id. */
export async function loadNotePhotos(): Promise<Record<string, string>> {
  const dir = await folder()
  return Object.fromEntries((await localNames(dir)).sort().map(name => [noteIdOf(name)!, dir + name]))
}

/** Deletes files here now, and from the backup at the next sync. */
async function removePhotos(dir: string, names: string[]): Promise<void> {
  if (!names.length) return
  await saveBackupState(now => ({ removed: [...now.removed, ...names] }))
  for (const name of names) await FileSystem.deleteAsync(dir + name, { idempotent: true })
}

/** Saves, replaces or (with null) removes a note's photo. */
export async function setNotePhoto(noteId: string, source: PhotoSource | null): Promise<void> {
  if (!notePhotosSupported) return
  const dir = await folder()
  const old = (await localNames(dir)).filter(name => noteIdOf(name) === noteId)
  if (source) {
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true })
    // A new name each time, so a replaced photo isn't shown from the image cache.
    await FileSystem.moveAsync({ from: await encodePhoto(source), to: `${dir}${noteId}_${Date.now()}.jpg` })
  }
  await removePhotos(dir, old)
  if (source || old.length) syncNotePhotos().catch(() => {})
}

/** The photos of these notes, once the notes are deleted. */
export async function removeNotePhotos(noteIds: string[]): Promise<void> {
  if (!notePhotosSupported || !noteIds.length) return
  const dir = await folder()
  const names = new Set([...(await localNames(dir)), ...(await backupState()).synced])
  await removePhotos(dir, [...names].filter(name => noteIds.includes(noteIdOf(name)!)))
  syncNotePhotos().catch(() => {})
}

/** This phone's copies only, once the account is deleted. */
export async function clearNotePhotos(): Promise<void> {
  if (notePhotosSupported) await FileSystem.deleteAsync(await folder(), { idempotent: true })
  await AsyncStorage.removeItem(await stateKey())
}

async function backupNames(userId: string): Promise<string[]> {
  const names: string[] = []
  for (let page = 0; ; page++) {
    const { data, error } = await bucket().list(userId, { limit: PAGE, offset: page * PAGE })
    if (error) throw error
    names.push(...data.map(file => file.name).filter(noteIdOf))
    if (data.length < PAGE) return names
  }
}

async function deleteFromBackup(userId: string, names: string[]): Promise<void> {
  for (let i = 0; i < names.length; i += PAGE) {
    const { error } = await bucket().remove(names.slice(i, i + PAGE).map(name => `${userId}/${name}`))
    if (error) throw error
  }
}

async function upload(userId: string, name: string, uri: string): Promise<void> {
  const file = await fetch(uri).then(res => res.arrayBuffer())
  const { error } = await bucket().upload(`${userId}/${name}`, file, { contentType: 'image/jpeg', upsert: true })
  if (error) throw error
}

async function download(userId: string, name: string, dir: string): Promise<void> {
  const { data, error } = await bucket().createSignedUrl(`${userId}/${name}`, 60)
  if (error) throw error
  const part = `${FileSystem.cacheDirectory}${name}`
  const { status } = await FileSystem.downloadAsync(data.signedUrl, part)
  if (status !== 200) throw new Error(`download ${status}`)
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true })
  await FileSystem.moveAsync({ from: part, to: dir + name })
}

async function sync(): Promise<void> {
  const userId = await currentUserId()
  if (!notePhotosSupported || !userId) return
  const { data, error } = await supabase.from('profiles').select('back_up_note_photos').eq('id', userId).single()
  if (error) throw error
  // Turned off, here or on another phone, which also emptied the backup.
  if (!data.back_up_note_photos) return saveBackupState(() => ({ on: false, synced: [], removed: [] }))
  await saveBackupState(() => ({ on: true }))

  const dir = await folder()
  const { removed, synced } = await backupState()
  await deleteFromBackup(userId, removed)
  const backedUp = new Set((await backupNames(userId)).filter(name => !removed.includes(name)))
  for (const name of await localNames(dir)) {
    if (backedUp.has(name)) continue
    // It was in the backup and is gone, so another phone removed it.
    if (synced.includes(name)) await FileSystem.deleteAsync(dir + name, { idempotent: true })
    else {
      await upload(userId, name, dir + name)
      backedUp.add(name)
    }
  }
  const here = new Set(await localNames(dir))
  // Read again: she may have removed one meanwhile.
  const removedSince = (await backupState()).removed.filter(name => !removed.includes(name))
  for (const name of backedUp) if (!here.has(name) && !removedSince.includes(name)) await download(userId, name, dir)
  await saveBackupState(now => ({ synced: [...backedUp], removed: now.removed.filter(name => !removed.includes(name)) }))
}

let running: Promise<void> | null = null
let again = false

/** Makes this phone and the backup match, if she turned the backup on. */
export function syncNotePhotos(): Promise<void> {
  if (running) {
    again = true
    return running
  }
  running = (async () => {
    do {
      again = false
      await sync()
    } while (again)
  })().finally(() => { running = null })
  return running
}

/** As last seen on this phone. */
export async function notePhotoBackupOn(): Promise<boolean> {
  return (await backupState()).on
}

/** Empties the backup and leaves this phone's photos alone. Throws if it couldn't. */
export async function deletePhotoBackup(): Promise<void> {
  const userId = await currentUserId()
  if (!userId) throw new Error('not-signed-in')
  await running?.catch(() => {})
  await deleteFromBackup(userId, await backupNames(userId))
  await saveBackupState(() => ({ synced: [], removed: [] }))
}

async function savePreference(on: boolean): Promise<void> {
  const userId = await currentUserId()
  if (!userId) throw new Error('not-signed-in')
  const { error } = await supabase.from('profiles').update({ back_up_note_photos: on }).eq('id', userId).select('id').single()
  if (error) throw error
  await saveBackupState(() => ({ on }))
}

/** Turning it off first brings every photo to this phone, then empties the backup. Throws if it couldn't. */
export async function setNotePhotoBackup(on: boolean): Promise<void> {
  if (on) {
    await saveBackupState(() => ({ synced: [], removed: [] }))
    await savePreference(true)
    return syncNotePhotos()
  }
  await syncNotePhotos()
  await savePreference(false)
  try {
    await deletePhotoBackup()
  } catch (error) {
    await savePreference(true)
    throw error
  }
}

/** Null when she backs out; 'denied' when the camera isn't allowed. */
export async function pickNotePhoto(from: 'camera' | 'library'): Promise<PhotoSource | null | 'denied'> {
  if (from === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return 'denied'
  const open = from === 'camera' ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync
  const result = await open({ mediaTypes: ['images'], quality: 1 })
  return result.canceled ? null : result.assets[0]
}

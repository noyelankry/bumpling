// Weekly bump photos. They live only on this phone; each file is named after when it was taken, so weeks follow her dates.
import { Platform } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as FileSystem from 'expo-file-system/legacy'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import { lastUserId } from './session'
import { pregnancySuffix, removeForAll } from './phonePregnancy'

export type PhotoSource = { uri: string; width: number }
export type BumpPhoto = { uri: string; takenAt: number }
/** `wanted` is null until she answers the invitation on Today. */
export type BumpSettings = { wanted: boolean | null; facing: 'front' | 'back' }

export const bumpPhotosSupported = Platform.OS !== 'web'
export const FIRST_BUMP_WEEK = 12

const MAX_WIDTH = 1600
const DEFAULTS: BumpSettings = { wanted: null, facing: 'back' }

const settingsBase = async () => `tinyfistbump_bump_photos_${(await lastUserId()) ?? 'local'}`
const settingsKey = async () => (await settingsBase()) + (await pregnancySuffix())
const userFolder = async () => `${FileSystem.documentDirectory}bump-photos/${(await lastUserId()) ?? 'local'}/`
/** The first pregnancy's photos sit in her folder itself; each later one has a folder inside it. */
const folder = async (pregnancyId?: string) => {
  const suffix = await pregnancySuffix(pregnancyId)
  return (await userFolder()) + (suffix && `${suffix.slice(1)}/`)
}

export async function loadBumpSettings(): Promise<BumpSettings> {
  const saved = await AsyncStorage.getItem(await settingsKey())
  return { ...DEFAULTS, ...(saved ? JSON.parse(saved) : {}) }
}

export async function saveBumpSettings(change: Partial<BumpSettings>): Promise<void> {
  await AsyncStorage.setItem(await settingsKey(), JSON.stringify({ ...(await loadBumpSettings()), ...change }))
}

/** Oldest first; the current pregnancy's, or an earlier one's. */
export async function loadBumpPhotos(pregnancyId?: string): Promise<BumpPhoto[]> {
  if (!bumpPhotosSupported) return []
  const dir = await folder(pregnancyId)
  if (!(await FileSystem.getInfoAsync(dir)).exists) return []
  const names = await FileSystem.readDirectoryAsync(dir)
  return names
    .filter(name => /^\d+\.jpg$/.test(name))
    .map(name => ({ uri: dir + name, takenAt: parseInt(name, 10) }))
    .sort((a, b) => a.takenAt - b.takenAt)
}

async function freeSlot(dir: string, takenAt: number): Promise<{ uri: string; takenAt: number }> {
  let at = Math.round(takenAt)
  while ((await FileSystem.getInfoAsync(`${dir}${at}.jpg`)).exists) at--
  return { uri: `${dir}${at}.jpg`, takenAt: at }
}

/** Re-encoding keeps files small and drops the location a gallery photo may carry. */
export async function encodePhoto(source: PhotoSource): Promise<string> {
  const job = ImageManipulator.manipulate(source.uri)
  if (source.width > MAX_WIDTH) job.resize({ width: MAX_WIDTH })
  return (await (await job.renderAsync()).saveAsync({ compress: 0.85, format: SaveFormat.JPEG })).uri
}

export async function addBumpPhoto(source: PhotoSource, takenAt: number): Promise<BumpPhoto> {
  const dir = await folder()
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true })
  const uri = await encodePhoto(source)
  const photo = await freeSlot(dir, takenAt)
  await FileSystem.moveAsync({ from: uri, to: photo.uri })
  await saveBumpSettings({ wanted: true })
  return photo
}

export async function redateBumpPhoto(photo: BumpPhoto, takenAt: number): Promise<BumpPhoto> {
  const moved = await freeSlot(await folder(), takenAt)
  await FileSystem.moveAsync({ from: photo.uri, to: moved.uri })
  return moved
}

export async function deleteBumpPhoto(photo: BumpPhoto): Promise<void> {
  await FileSystem.deleteAsync(photo.uri, { idempotent: true })
}

/** For account deletion only; call it before signing out. Signing out keeps the photos. */
export async function clearBumpPhotos(): Promise<void> {
  if (bumpPhotosSupported) await FileSystem.deleteAsync(await userFolder(), { idempotent: true })
  await removeForAll(await settingsBase())
}

/** When a gallery photo was taken, if it says so and it falls within this pregnancy. */
export function photoDate(exif: Record<string, any> | null | undefined, lmp: Date, now: number): number | null {
  const parts = String(exif?.DateTimeOriginal ?? '').match(/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/)?.slice(1).map(Number)
  if (!parts) return null
  const at = new Date(parts[0], parts[1] - 1, parts[2], parts[3], parts[4], parts[5]).getTime()
  return at >= lmp.getTime() && at <= now ? at : null
}

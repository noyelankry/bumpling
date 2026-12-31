// Which pregnancy the data kept only on this phone belongs to. Readable without a connection.
import AsyncStorage from '@react-native-async-storage/async-storage'
import { lastUserId } from './session'

/** The first one this phone knew keeps the names used before there could be several, so nothing is ever moved. */
type Known = { first: string; current: string }

const knownKey = (userId: string) => `tinyfistbump_phone_pregnancy_${userId}`

async function known(userId: string): Promise<Known | null> {
  return JSON.parse((await AsyncStorage.getItem(knownKey(userId))) ?? 'null')
}

/** Remembers her current pregnancy; call it whenever the server confirms one. */
export async function rememberPregnancy(userId: string, id: string): Promise<void> {
  const now = await known(userId)
  if (now?.current !== id) await AsyncStorage.setItem(knownKey(userId), JSON.stringify({ first: now?.first ?? id, current: id }))
}

/** What to add to a name: nothing for the first pregnancy, its id for a later one. */
export async function pregnancySuffix(pregnancyId?: string): Promise<string> {
  const userId = await lastUserId()
  const now = userId ? await known(userId) : null
  const id = pregnancyId ?? now?.current
  return !id || id === now?.first ? '' : `_${id}`
}

/** Removes a saved key for every pregnancy, for account deletion. */
export async function removeForAll(baseKey: string): Promise<void> {
  const keys = (await AsyncStorage.getAllKeys()).filter(key => key === baseKey || key.startsWith(`${baseKey}_`))
  await Promise.all(keys.map(key => AsyncStorage.removeItem(key)))
}

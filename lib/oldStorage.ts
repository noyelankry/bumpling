// The app was renamed on 2026-12-31. Moves what a phone saved under the old name, once.
import AsyncStorage from '@react-native-async-storage/async-storage'

const OLD = 'bumpling_'
const NEW = 'tinyfistbump_'

export async function moveOldStorage(): Promise<void> {
  const keys = await AsyncStorage.getAllKeys()
  const old = keys.filter(key => key.startsWith(OLD))
  if (!old.length) return
  const renamed = (key: string) => NEW + key.slice(OLD.length)
  const values = await AsyncStorage.multiGet(old.filter(key => !keys.includes(renamed(key))))
  await AsyncStorage.multiSet(values.flatMap(([key, value]) => value === null ? [] : [[renamed(key), value] as [string, string]]))
  await AsyncStorage.multiRemove(old)
}

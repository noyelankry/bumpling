import AsyncStorage from '@react-native-async-storage/async-storage'
import { moveOldStorage } from '../lib/oldStorage'

beforeEach(() => AsyncStorage.clear())

test('moves everything saved under the old name, and nothing else', async () => {
  await AsyncStorage.multiSet([['bumpling_language', 'he'], ['bumpling_bump_photos_a_b', '{"wanted":true}'], ['sb-token', 'x']])
  await moveOldStorage()
  await moveOldStorage()
  expect([...await AsyncStorage.getAllKeys()].sort()).toEqual(['sb-token', 'tinyfistbump_bump_photos_a_b', 'tinyfistbump_language'])
  expect(await AsyncStorage.getItem('tinyfistbump_language')).toBe('he')
  expect(await AsyncStorage.getItem('tinyfistbump_bump_photos_a_b')).toBe('{"wanted":true}')
})

test('never overwrites something newer', async () => {
  await AsyncStorage.multiSet([['bumpling_language', 'he'], ['tinyfistbump_language', 'en']])
  await moveOldStorage()
  expect(await AsyncStorage.getItem('tinyfistbump_language')).toBe('en')
  expect(await AsyncStorage.getItem('bumpling_language')).toBeNull()
})

test('keeps the old copy when saving the new one fails', async () => {
  await AsyncStorage.setItem('bumpling_language', 'he')
  jest.spyOn(AsyncStorage, 'multiSet').mockRejectedValueOnce(new Error('full'))
  await expect(moveOldStorage()).rejects.toThrow()
  expect(await AsyncStorage.getItem('bumpling_language')).toBe('he')
})

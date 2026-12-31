// Local-only language preference — not synced to Supabase (the profiles table has no language column).
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Localization from 'expo-localization'

const STORAGE_KEY = 'tinyfistbump_language'

export type Language = 'en' | 'he'

export async function loadLanguage(): Promise<Language | null> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY)
  return raw === 'en' || raw === 'he' ? raw : null
}

/** The chosen language, or the phone's own until one is chosen. */
export async function resolveLanguage(): Promise<Language> {
  return (await loadLanguage()) ?? (Localization.getLocales()[0]?.languageCode === 'he' ? 'he' : 'en')
}

export async function saveLanguage(lang: Language): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, lang)
}

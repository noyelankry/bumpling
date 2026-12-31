import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { I18nManager, Platform, StyleSheet, View } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { reloadAppAsync } from 'expo'
import { colors } from '../theme'
import i18next from './index'
import { resolveLanguage, saveLanguage, type Language } from './languageStorage'

type LanguageContextValue = {
  language: Language
  isRTL: boolean
  /** RTL on web only: native already mirrors left/right styles, so mirroring them by hand flips them back. */
  mirrorStyles: boolean
  setLanguage: (lang: Language) => Promise<void>
}

const LanguageContext = createContext<LanguageContextValue | null>(null)

function isRTLFor(lang: Language) {
  return lang === 'he'
}

function applyWebDirection(lang: Language) {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return
  document.documentElement.dir = isRTLFor(lang) ? 'rtl' : 'ltr'
  document.documentElement.lang = lang
}

const RELOADED_KEY = 'tinyfistbump_reloaded_for_rtl'

/** Phones only change direction when the app starts, so start it again. Once: never loop if that didn't help. */
async function reloadForDirection(rtl: boolean): Promise<boolean> {
  if (Platform.OS === 'web') return false
  if (rtl === I18nManager.isRTL) {
    await AsyncStorage.removeItem(RELOADED_KEY)
    return false
  }
  if (await AsyncStorage.getItem(RELOADED_KEY) === String(rtl)) return false
  await AsyncStorage.setItem(RELOADED_KEY, String(rtl))
  await reloadAppAsync('Layout direction changed')
  return true
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [covered, setCovered] = useState(Platform.OS !== 'web')
  const [language, setLanguageState] = useState<Language>('en')
  const [isRTL, setIsRTL] = useState(I18nManager.isRTL)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const resolved = await resolveLanguage()
      if (cancelled) return

      await i18next.changeLanguage(resolved)
      I18nManager.allowRTL(true)
      I18nManager.forceRTL(isRTLFor(resolved))
      applyWebDirection(resolved)

      setLanguageState(resolved)
      setIsRTL(isRTLFor(resolved))
      if (!await reloadForDirection(isRTLFor(resolved)).catch(() => false)) setCovered(false)
    })().catch(() => setCovered(false))
    return () => { cancelled = true }
  }, [])

  async function setLanguage(lang: Language) {
    await saveLanguage(lang)
    await i18next.changeLanguage(lang)

    const nextRTL = isRTLFor(lang)
    applyWebDirection(lang)
    I18nManager.forceRTL(nextRTL)

    setLanguageState(lang)
    setIsRTL(nextRTL)
    await reloadForDirection(nextRTL).catch(() => false)
  }

  return (
    <LanguageContext.Provider value={{ language, isRTL, mirrorStyles: isRTL && Platform.OS === 'web', setLanguage }}>
      {children}
      {covered && <View style={styles.cover} />}
    </LanguageContext.Provider>
  )
}

export function useLanguage() {
  const ctx = useContext(LanguageContext)
  if (!ctx) throw new Error('useLanguage must be used within a LanguageProvider')
  return ctx
}

const styles = StyleSheet.create({
  cover: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.background },
})

import { useEffect, useRef } from 'react'
import { Alert, Platform } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { useTranslation } from 'react-i18next'

/** Confirms before leaving a screen with unsaved edits. Returns a function that lets the next exit through. */
export function useUnsavedGuard(isDirty: boolean): () => void {
  const navigation = useNavigation()
  const { t } = useTranslation('profile')
  const allowed = useRef(false)

  // beforeRemove covers the back button, the iOS swipe and Android's back alike.
  useEffect(() => navigation.addListener('beforeRemove', (e: any) => {
    if (!isDirty || allowed.current) return
    e.preventDefault()
    const leave = () => navigation.dispatch(e.data.action)
    if (Platform.OS === 'web') {
      if (window.confirm(t('unsavedChangesConfirmWeb'))) leave()
    } else {
      Alert.alert(t('unsavedChangesTitle'), t('unsavedChangesBody'), [
        { text: t('cancel'), style: 'cancel' },
        { text: t('discard'), style: 'destructive', onPress: leave },
      ])
    }
  }), [navigation, isDirty, t])

  // Closing or refreshing a browser tab never reaches the navigator.
  useEffect(() => {
    if (Platform.OS !== 'web') return
    const handler = (e: BeforeUnloadEvent) => {
      if (!isDirty || allowed.current) return
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [isDirty])

  return () => { allowed.current = true }
}

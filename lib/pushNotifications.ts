import { useEffect } from 'react'
import { Linking, Platform } from 'react-native'
import { useRouter, type Href } from 'expo-router'
import AsyncStorage from '@react-native-async-storage/async-storage'
import Constants from 'expo-constants'
import * as Notifications from 'expo-notifications'
import i18next from './i18n'
import { confirmed } from './saving'
import { lastUserId } from './session'
import { supabase } from './supabase'

export type PushStatus = 'granted' | 'askable' | 'blocked' | 'unsupported'

const TOKEN_KEY = 'tinyfistbump_push_token'

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
})

export async function getPushStatus(): Promise<PushStatus> {
  const { granted, canAskAgain } = await Notifications.getPermissionsAsync()
  if (granted) return 'granted'
  return canAskAgain ? 'askable' : 'blocked'
}

/** Saves this device's push token for the signed-in user; does nothing without permission. */
export async function registerPushToken(): Promise<boolean> {
  try {
    if ((await getPushStatus()) !== 'granted') return false
    const projectId = Constants.expoConfig?.extra?.eas?.projectId
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId })
    const { error } = await supabase.rpc('register_push_token', {
      push_token: token,
      push_language: i18next.language === 'he' ? 'he' : 'en',
    })
    if (error) throw error
    await AsyncStorage.setItem(TOKEN_KEY, token)
    return true
  } catch (error) {
    console.warn('Push registration failed', error)
    return false
  }
}

/** Asks for permission, or opens system settings if it was already refused. */
export async function askForNotifications(): Promise<PushStatus> {
  if ((await getPushStatus()) === 'blocked') {
    await Linking.openSettings()
    return 'blocked'
  }
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Tiny Fist Bump',
      importance: Notifications.AndroidImportance.DEFAULT,
    })
  }
  await Notifications.requestPermissionsAsync()
  return getPushStatus()
}

export async function enablePush(): Promise<{ status: PushStatus; registered: boolean }> {
  const status = await askForNotifications()
  return { status, registered: status === 'granted' && await registerPushToken() }
}

/** Call before signing out, while the session can still delete its own row. Throws if it couldn't. */
export async function unregisterPushToken(): Promise<void> {
  const token = await AsyncStorage.getItem(TOKEN_KEY)
  if (!token) return
  await confirmed(supabase.from('push_tokens').delete().eq('token', token))
  await AsyncStorage.removeItem(TOKEN_KEY)
}

export function usePushNotifications(userId: string | null | undefined, language: string) {
  const router = useRouter()
  const response = Notifications.useLastNotificationResponse()

  useEffect(() => {
    if (userId) registerPushToken()
  }, [userId, language])

  useEffect(() => {
    const data = response?.notification.request.content.data
    if (data?.type !== 'craving' && data?.type !== 'reminder') return
    let cancelled = false
    // The account saved on the phone is enough here: confirming it can take seconds.
    lastUserId().then(id => {
      if (cancelled || !(userId || id)) return
      Notifications.clearLastNotificationResponse()
      router.navigate(data.type === 'reminder' ? (data.path as Href) : '/(tabs)/cravings')
    })
    return () => { cancelled = true }
  }, [userId, response])
}

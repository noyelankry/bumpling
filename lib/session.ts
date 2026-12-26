import AsyncStorage from '@react-native-async-storage/async-storage'
import { isAuthRetryableFetchError } from '@supabase/supabase-js'
import { supabase } from './supabase'

const LAST_USER_KEY = 'bumpling_last_user'
const OFFLINE_AFTER_MS = 4000

// After one timeout, later calls give up quickly instead of each waiting in turn.
let offlineUntil = 0

/** The account last confirmed on this phone; never touches the network. */
export function lastUserId(): Promise<string | null> {
  return AsyncStorage.getItem(LAST_USER_KEY)
}

export function forgetLastUser(): Promise<void> {
  return AsyncStorage.removeItem(LAST_USER_KEY)
}

/** Resolves to `fallback` if `work` is still waiting on the network after a few seconds. */
export function orWhenOffline<T>(work: Promise<T>, fallback: T, afterMs = OFFLINE_AFTER_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout>
  const timeout = new Promise<T>(resolve => {
    timer = setTimeout(() => {
      offlineUntil = Date.now() + 30_000
      resolve(fallback)
    }, Date.now() < offlineUntil ? 500 : afterMs)
  })
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer))
}

/** The signed-in user, falling back to the last confirmed one only when the server can't be reached. */
export async function currentUserId(): Promise<string | null> {
  const saved = await lastUserId()
  const check = supabase.auth.getClaims().then(async ({ data, error }) => {
    const userId = data?.claims?.sub
    if (!userId) return isAuthRetryableFetchError(error) ? saved : null
    if (userId !== saved) await AsyncStorage.setItem(LAST_USER_KEY, userId)
    return userId
  })
  return saved ? orWhenOffline(check, saved) : check
}

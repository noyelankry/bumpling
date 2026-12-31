import AsyncStorage from '@react-native-async-storage/async-storage'
import { isAuthRetryableFetchError } from '@supabase/supabase-js'
import { supabase } from './supabase'

const LAST_USER_KEY = 'tinyfistbump_last_user'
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

/** The signed-in user, read from the phone. Falls back to the last confirmed one when an expired session can't be renewed offline. */
export async function currentUserId(): Promise<string | null> {
  const saved = await lastUserId()
  // Not getClaims(): without WebCrypto (iOS, Android) that is a server request on every call.
  const check = supabase.auth.getSession().then(async ({ data, error }) => {
    const userId = data.session?.user.id
    if (!userId) return isAuthRetryableFetchError(error) ? saved : null
    if (userId !== saved) await AsyncStorage.setItem(LAST_USER_KEY, userId)
    return userId
  })
  return saved ? orWhenOffline(check, saved) : check
}

/** Signs out on this phone if the server says the account or session is gone. Offline or a server fault changes nothing. */
export async function verifySession(): Promise<void> {
  const { error } = await supabase.auth.getUser()
  if (error?.status === 401 || error?.status === 403) await supabase.auth.signOut({ scope: 'local' })
}

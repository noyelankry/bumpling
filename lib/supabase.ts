import { AppState, Platform } from 'react-native'
import { createClient } from '@supabase/supabase-js'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as SecureStore from 'expo-secure-store'
import { fetchWithLimit } from './timeLimit'

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!
const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY!

// Keychain-backed on native, where the session token guards health-adjacent
// data — SecureStore has no web equivalent (no OS keychain in a browser), so
// web falls back to AsyncStorage (itself just localStorage there).
const SecureStoreAdapter = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
}

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    storage: (Platform.OS === 'web' ? AsyncStorage : SecureStoreAdapter) as any,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
  global: { fetch: fetchWithLimit },
})

const POLL_MS = 20_000

/**
 * Runs `onChange` whenever rows of `table` change, for screens where mom and
 * her partner may be looking at the same data. Also runs it when the app comes
 * back to the front, after a lost connection, and every `pollMs` as a safety net.
 * `filter` is a PostgREST-style string; omit it to rely on RLS alone.
 */
export function subscribeToTable(table: string, onChange: () => void, { filter, pollMs = POLL_MS }: { filter?: string; pollMs?: number } = {}) {
  let stopped = false
  let joined = false
  let channel: ReturnType<typeof supabase.channel> | undefined
  // Joining before the session is read would listen as a signed-out visitor, who gets nothing.
  supabase.realtime.setAuth().catch(() => {}).then(() => {
    if (stopped) return
    channel = supabase
      .channel(`${table}:${filter ?? 'all'}:${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table, filter }, onChange)
      .subscribe(status => {
        if (status !== 'SUBSCRIBED') return
        if (joined && !stopped) onChange()
        joined = true
      })
  })
  const appState = AppState.addEventListener('change', state => { if (state === 'active') onChange() })
  const timer = setInterval(() => { if (AppState.currentState === 'active') onChange() }, pollMs)
  return () => {
    stopped = true
    clearInterval(timer)
    appState.remove()
    if (channel) supabase.removeChannel(channel)
  }
}

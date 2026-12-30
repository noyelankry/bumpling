import { registerPushToken, unregisterPushToken } from './pushNotifications'
import { confirmed } from './saving'
import { supabase } from './supabase'

/** Throws, still signed in, if the server can't be reached: this phone would keep getting notifications. */
export async function logOut(): Promise<void> {
  await unregisterPushToken()
  try {
    await confirmed(supabase.auth.signOut())
  } catch (error) {
    registerPushToken()
    throw error
  }
}

import { registerPushToken, unregisterPushToken } from './pushNotifications'
import { confirmed } from './saving'
import { supabase } from './supabase'

/** Signs out this phone only. Throws, still signed in, if the server can't be reached: this phone would keep getting notifications. */
export async function logOut(): Promise<void> {
  await unregisterPushToken()
  try {
    await confirmed(supabase.auth.signOut({ scope: 'local' }))
  } catch (error) {
    registerPushToken()
    throw error
  }
}

// The record of what was accepted at sign-up. Append-only on the server.
import AsyncStorage from '@react-native-async-storage/async-storage'
import { supabase } from './supabase'
import { confirmed } from './saving'
import { HEALTH_CONSENT_VERSION, PRIVACY_VERSION, TERMS_VERSION } from './legal'

const UNSENT_KEY = 'tinyfistbump_unsent_consent'

/** Records what this account accepted, once. If it can't be sent, retryConsent() sends it later. */
export async function recordConsent(userId: string): Promise<void> {
  try {
    const { data, error } = await supabase.from('consent_logs').select('id').eq('user_id', userId).limit(1)
    if (error) throw error
    if (!data.length) {
      await confirmed(supabase.from('consent_logs').insert([
        { user_id: userId, document: 'terms', version: TERMS_VERSION },
        { user_id: userId, document: 'privacy', version: PRIVACY_VERSION },
        { user_id: userId, document: 'health_data', version: HEALTH_CONSENT_VERSION },
        { user_id: userId, document: 'age_attestation', version: TERMS_VERSION },
      ]))
    }
    await AsyncStorage.removeItem(UNSENT_KEY)
  } catch {
    await AsyncStorage.setItem(UNSENT_KEY, userId)
  }
}

export async function retryConsent(userId: string): Promise<void> {
  if ((await AsyncStorage.getItem(UNSENT_KEY)) === userId) await recordConsent(userId)
}

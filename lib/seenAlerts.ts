// Which notifications this phone has already shown in the list, per account.
import AsyncStorage from '@react-native-async-storage/async-storage'
import { stillSeen } from './alerts'
import type { Entry } from './brainDump'
import { lastUserId } from './session'

const seenKey = async () => `tinyfistbump_seen_alerts_${(await lastUserId()) ?? 'local'}`

let seen: string[] | null = null
const listeners = new Set<() => void>()

function set(ids: string[] | null) {
  seen = ids
  listeners.forEach(listener => listener())
}

export const seenAlerts = () => seen

export function onSeenAlerts(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export async function loadSeenAlerts(): Promise<void> {
  if (seen) return
  const saved = await AsyncStorage.getItem(await seenKey())
  // A save may have finished while this was reading.
  if (!seen) set(JSON.parse(saved ?? '[]'))
}

export async function saveSeenAlerts(ids: string[]): Promise<void> {
  set(ids)
  await AsyncStorage.setItem(await seenKey(), JSON.stringify(ids))
}

/** Call only with entries that just loaded: older ones would undo what another screen has marked. */
export async function updateSeenAlerts(entries: Entry[]): Promise<void> {
  await loadSeenAlerts()
  if (!seen) return
  const next = stillSeen(seen, entries)
  if (next.length < seen.length) await saveSeenAlerts(next)
}

export function forgetSeenAlerts(): void {
  set(null)
}

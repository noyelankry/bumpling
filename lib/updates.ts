// Whether the app talks about weeks, sizes and deadlines. Screens go quiet when it doesn't.
import { useEffect, useState } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { currentPregnancyId, lastSeenUpdates, onCarePlanChange, savedUpdates, saveUpdatesOff, updatesState, type Updates } from './carePlan'
import { useToday } from './today'

export const FIRST_ASK_WEEK = 41

const keptKey = async () => `tinyfistbump_keep_updates_${(await currentPregnancyId()) ?? 'local'}`

/** Whether she already chose to keep going after the due date. */
export async function keptUpdates(): Promise<boolean> {
  return (await AsyncStorage.getItem(await keptKey())) !== null
}

export async function keepUpdates(): Promise<void> {
  await AsyncStorage.setItem(await keptKey(), 'true')
}

export async function stopUpdates(): Promise<void> {
  await saveUpdatesOff(true)
}

export async function resumeUpdates(): Promise<void> {
  await saveUpdatesOff(false)
  await keepUpdates()
}

/** Follows changes even while the screen is covered by another; null until this phone's copy is read. */
export function useUpdates(): Updates | null {
  const today = useToday()
  const [updates, setUpdates] = useState<Updates | null>(lastSeenUpdates)

  useEffect(() => {
    let gone = false
    const read = () => updatesState().then(now => { if (!gone) setUpdates(lastSeenUpdates() ?? now) })
    savedUpdates().then(seen => { if (!gone && seen) setUpdates(now => now ?? seen) })
    read()
    const stop = onCarePlanChange(read)
    return () => { gone = true; stop() }
  }, [today])

  return updates
}

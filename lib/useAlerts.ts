import { useCallback, useSyncExternalStore } from 'react'
import { useFocusEffect } from 'expo-router'
import { currentAlerts } from './alerts'
import type { Entry } from './brainDump'
import type { ReminderSettings } from './reminderPlan'
import { loadSeenAlerts, onSeenAlerts, seenAlerts } from './seenAlerts'
import type { useCarePlan } from './useCarePlan'

/** The current notifications, and the ids not opened yet. Empty until everything has loaded. */
export function useAlerts(plan: ReturnType<typeof useCarePlan>, entries: Entry[] | null, settings: ReminderSettings | null) {
  const seen = useSyncExternalStore(onSeenAlerts, seenAlerts, seenAlerts)
  useFocusEffect(useCallback(() => { loadSeenAlerts() }, []))

  const { items, lmp, updates, isPartnerView, hasPregnancy, hasItems } = plan
  const ready = hasPregnancy && hasItems && updates !== null && entries !== null && settings !== null && seen !== null
  const alerts = ready ? currentAlerts({ items, lmp, updates, isPartner: isPartnerView, settings, entries }, new Date()) : []

  return { ready, alerts, unseen: ready ? alerts.filter(a => !seen.includes(a.id)).map(a => a.id) : [] }
}

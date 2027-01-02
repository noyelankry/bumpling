import { useCallback, useState, useSyncExternalStore } from 'react'
import { useFocusEffect } from 'expo-router'
import { currentAlerts, isBagTime } from './alerts'
import { lastSeenBag, loadBag } from './bag'
import { leftToPack } from './bagItems'
import type { Entry } from './brainDump'
import type { ReminderSettings } from './reminderPlan'
import { loadSeenAlerts, onSeenAlerts, seenAlerts } from './seenAlerts'
import { today } from './today'
import type { useCarePlan } from './useCarePlan'

/** The current notifications, and the ids not opened yet. Empty until everything has loaded. */
export function useAlerts(plan: ReturnType<typeof useCarePlan>, entries: Entry[] | null, settings: ReminderSettings | null) {
  const seen = useSyncExternalStore(onSeenAlerts, seenAlerts, seenAlerts)
  useFocusEffect(useCallback(() => { loadSeenAlerts() }, []))

  const { items, lmp, updates, isPartnerView, hasPregnancy, hasItems } = plan
  const bagTime = hasPregnancy && isBagTime(lmp, updates, today())
  const [bagLeft, setBagLeft] = useState<number | null>(null)
  useFocusEffect(useCallback(() => {
    if (bagTime) loadBag().catch(() => lastSeenBag() ?? []).then(items => setBagLeft(leftToPack(items)))
  }, [bagTime]))

  const ready = hasPregnancy && hasItems && updates !== null && entries !== null && settings !== null && seen !== null && (!bagTime || bagLeft !== null)
  const alerts = ready ? currentAlerts({ items, lmp, updates, isPartner: isPartnerView, settings, entries, bagLeft: bagLeft ?? 0 }, new Date()) : []

  return { ready, alerts, unseen: ready ? alerts.filter(a => !seen.includes(a.id)).map(a => a.id) : [] }
}

// Shared by Today and Plan: shows what this phone saw last, then swaps in the server's answer.
import { useCallback, useEffect, useState } from 'react'
import { useFocusEffect } from 'expo-router'
import { today } from './today'
import { currentRole, lastSeenCarePlan, loadCareItems, loadLMP, refreshCareItems, type CareItemWithCustom } from './carePlan'
import { subscribeToTable } from './supabase'
import { updateWidget } from './widget'

const NO_ITEMS: CareItemWithCustom[] = []

export function useCarePlan() {
  const [pregnancy, setPregnancy] = useState<{ lmp: Date; isPartnerView: boolean } | null>(null)
  const [items, setItems] = useState<CareItemWithCustom[] | null>(null)

  useFocusEffect(useCallback(() => {
    let gone = false
    lastSeenCarePlan().then(seen => {
      if (gone || !seen) return
      // Only fills blanks, so it can never replace a newer answer.
      setPregnancy(now => now ?? { lmp: seen.lmp, isPartnerView: seen.role === 'partner' })
      setItems(now => now ?? seen.items)
    })
    Promise.all([loadLMP(), currentRole()]).then(([lmp, role]) => {
      if (!gone) setPregnancy({ lmp, isPartnerView: role === 'partner' })
    })
    const show = (loaded: CareItemWithCustom[]) => {
      // Empty means the request failed; keep what's on screen.
      if (!gone) setItems(now => (loaded.length || !now ? loaded : now))
    }
    loadCareItems().then(show)
    const unsubscribe = subscribeToTable('care_items', () => { refreshCareItems().then(show) })
    return () => { gone = true; unsubscribe() }
  }, []))

  useEffect(() => { if (pregnancy && items) updateWidget(pregnancy.lmp, items) }, [pregnancy, items])

  return {
    lmp: pregnancy?.lmp ?? today(),
    isPartnerView: pregnancy?.isPartnerView ?? false,
    items: items ?? NO_ITEMS,
    hasPregnancy: pregnancy !== null,
    hasItems: items !== null,
  }
}

// Shared by Today and Plan: shows what this phone saw last, then swaps in the server's answer.
import { useCallback, useEffect, useState } from 'react'
import { useFocusEffect } from 'expo-router'
import { today } from './today'
import { currentRole, lastSeenCarePlan, loadCareItems, loadLMP, refreshCareItems, refreshPregnancy, type CareItemWithCustom } from './carePlan'
import { subscribeToTable } from './supabase'
import { useUpdates } from './updates'
import { updateWidget } from './widget'

const NO_ITEMS: CareItemWithCustom[] = []

export function useCarePlan() {
  const [pregnancy, setPregnancy] = useState<{ lmp: Date; isPartnerView: boolean } | null>(null)
  const [items, setItems] = useState<CareItemWithCustom[] | null>(null)

  const updates = useUpdates()

  useFocusEffect(useCallback(() => {
    let gone = false
    lastSeenCarePlan().then(seen => {
      if (gone || !seen) return
      // Only fills blanks, so it can never replace a newer answer.
      setPregnancy(now => now ?? { lmp: seen.lmp, isPartnerView: seen.role === 'partner' })
      setItems(now => now ?? seen.items)
    })
    const showPregnancy = () => Promise.all([loadLMP(), currentRole()]).then(([lmp, role]) => {
      if (!gone) setPregnancy(now => (now?.lmp.getTime() === lmp.getTime() && now.isPartnerView === (role === 'partner') ? now : { lmp, isPartnerView: role === 'partner' }))
    })
    showPregnancy()
    const show = (loaded: CareItemWithCustom[]) => {
      // Empty means the request failed; keep what's on screen.
      if (!gone) setItems(now => (loaded.length || !now ? loaded : now))
    }
    loadCareItems().then(show)
    const unsubscribe = [
      subscribeToTable('care_items', () => { refreshCareItems().then(show) }),
      subscribeToTable('pregnancies', () => { refreshPregnancy().then(() => { showPregnancy(); return loadCareItems() }).then(show) }),
    ]
    return () => { gone = true; unsubscribe.forEach(stop => stop()) }
  }, []))

  useEffect(() => { if (pregnancy && items && updates) updateWidget(pregnancy.lmp, items, updates) }, [pregnancy, items, updates])

  return {
    lmp: pregnancy?.lmp ?? today(),
    isPartnerView: pregnancy?.isPartnerView ?? false,
    items: items ?? NO_ITEMS,
    updates,
    hasPregnancy: pregnancy !== null && updates !== null,
    hasItems: items !== null,
  }
}

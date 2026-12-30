import { useCallback, useState } from 'react'
import { useFocusEffect } from 'expo-router'
import { loadPartner } from './partner'
import { lastSeenPrevious, loadPrevious, type PreviousPregnancy } from './previousPregnancies'
import { tryLoad } from './saving'

/** Her earlier pregnancies (null until known) and her partner's first name. */
export function usePrevious(): { previous: PreviousPregnancy[] | null; partnerName: string } {
  const [previous, setPrevious] = useState<PreviousPregnancy[] | null>(() => (lastSeenPrevious().length ? lastSeenPrevious() : null))
  const [partnerName, setPartnerName] = useState('')

  useFocusEffect(useCallback(() => {
    let gone = false
    loadPartner().then(({ name }) => { if (!gone) setPartnerName(name.trim().split(/\s+/)[0]) }, () => {})
    tryLoad(loadPrevious()).then(all => { if (!gone && all) setPrevious(all) })
    return () => { gone = true }
  }, []))

  return { previous, partnerName }
}

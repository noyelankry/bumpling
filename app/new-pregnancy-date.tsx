import { useLocalSearchParams, useRouter } from 'expo-router'
import { LmpPage } from '../components/LmpPage'
import { startNewPregnancy } from '../lib/previousPregnancies'

export default function NewPregnancyDateScreen() {
  const router = useRouter()
  const { share } = useLocalSearchParams<{ share?: string }>()

  function next() {
    // So that going back can't return to Profile as it was.
    if (router.canDismiss()) router.dismissAll()
    router.replace('/(auth)/catch-up')
  }

  return <LmpPage save={date => startNewPregnancy(date, share === '1')} onSaved={next} />
}

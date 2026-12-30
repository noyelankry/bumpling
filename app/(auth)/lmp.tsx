import { useRouter } from 'expo-router'
import { LmpPage } from '../../components/LmpPage'
import { saveLMP } from '../../lib/carePlan'

export default function LmpScreen() {
  const router = useRouter()
  return <LmpPage save={saveLMP} onSaved={() => router.replace('/(auth)/catch-up')} />
}

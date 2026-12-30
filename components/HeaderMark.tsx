// The baby face beside the app's name on the tabs. It leaves when updates are off.
import { View } from 'react-native'
import { useUpdates } from '../lib/updates'
import { BabyMark } from './illustrations'

export function HeaderMark() {
  const updates = useUpdates()
  if (updates !== null && updates !== 'on') return null
  return <View style={{ opacity: updates ? 1 : 0 }}><BabyMark size={34} /></View>
}

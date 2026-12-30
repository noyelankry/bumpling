import { useCallback, useMemo, useState } from 'react'
import { View, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native'
import { Text } from '../components/Text'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter, useFocusEffect } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { colors, spacing, radius, fonts } from '../lib/theme'
import { AppointmentLists } from '../components/AppointmentLists'
import { useToday } from '../lib/today'
import { DEFAULT_CARE_ITEMS, loadCareItems, loadLMP, computeCareItems, type CareItemWithCustom } from '../lib/carePlan'
import { useUpdates } from '../lib/updates'
import { goBack } from '../lib/navigation'
import { useDirectionalIcon } from '../lib/i18n/useDirectionalIcon'

export default function AppointmentsScreen() {
  const today = useToday()
  const router = useRouter()
  const { t } = useTranslation('appointments')
  const { t: tCommon } = useTranslation('common')
  const { back: backIcon } = useDirectionalIcon()
  const back = () => goBack(router, '/(tabs)/plan')
  const [items, setItems] = useState<CareItemWithCustom[]>(DEFAULT_CARE_ITEMS)
  const [lmp, setLmp] = useState<Date>(today)
  // Avoids flashing DEFAULT_CARE_ITEMS's generic unscheduled state before
  // the real, possibly-scheduled data loads.
  const [loaded, setLoaded] = useState(false)
  const updates = useUpdates()

  useFocusEffect(useCallback(() => {
    Promise.all([loadCareItems(), loadLMP()]).then(([careItems, lmpDate]) => {
      setItems(careItems)
      setLmp(lmpDate)
      setLoaded(true)
    })
  }, []))

  const computed = useMemo(() => computeCareItems(items, lmp, today), [items, lmp, today])

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={back} hitSlop={8} accessibilityLabel={tCommon('back')}>
          <Ionicons name={backIcon} size={26} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('title')}</Text>
        <TouchableOpacity onPress={() => router.push('/add-item')} hitSlop={8} accessibilityLabel={t('addLabel')}>
          <Ionicons name="add" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {!loaded || !updates ? (
          <View style={styles.loadingState}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : (
          <AppointmentLists items={computed} bookedOnly={updates !== 'on'} />
        )}

      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md, paddingTop: spacing.md, paddingBottom: spacing.sm },
  headerTitle: { fontFamily: fonts.headline, fontSize: 17, color: colors.textPrimary },

  scroll: { paddingHorizontal: spacing.md, paddingTop: spacing.xs, paddingBottom: 56 },
  loadingState: { paddingVertical: spacing.lg * 2, alignItems: 'center' },
})

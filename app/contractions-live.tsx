import { useEffect, useState } from 'react'
import { View, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator } from 'react-native'
import { Text } from '../components/Text'
import { clock, LastHour, timeOfDay, UrgentSheet } from '../components/contractions'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { colors, spacing, radius, fonts } from '../lib/theme'
import { goBack } from '../lib/navigation'
import { useDirectionalIcon } from '../lib/i18n/useDirectionalIcon'
import { currentSession, statsFor } from '../lib/contractionRules'
import { useSharedContractions } from '../lib/contractionShare'

/** The partner's read-only view of the timer, while it's shared. */
export default function ContractionsLiveScreen() {
  const router = useRouter()
  const { t } = useTranslation('contractions')
  const { t: tCommon } = useTranslation('common')
  const { back: backIcon } = useDirectionalIcon()
  const { shared, offline } = useSharedContractions()
  const [now, setNow] = useState(Date.now())
  const [showWhen, setShowWhen] = useState(false)

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(timer)
  }, [])

  const session = shared ? currentSession(shared.contractions, now) : []
  const last = session[session.length - 1]
  const active = last?.end === null
  const reached = !!shared?.reached && session.length > 0

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => goBack(router, '/(tabs)')} hitSlop={8} accessibilityRole="button" accessibilityLabel={tCommon('back')}>
          <Ionicons name={backIcon} size={26} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('live.title')}</Text>
        <View style={{ width: 26 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {shared === undefined && !offline && <ActivityIndicator color={colors.primary} style={styles.loading} />}

        {shared !== undefined && (
          <View style={[styles.status, reached && styles.statusReached]} accessibilityLiveRegion="polite">
            {reached && <Text style={styles.statusTitle}>{t('live.reachedTitle')}</Text>}
            {last ? <LastHour stats={statsFor(session, now)} /> : (
              <>
                <Text style={styles.statusTitle}>{t(shared ? 'live.emptyTitle' : 'live.offTitle')}</Text>
                <Text style={styles.statusBody}>{t(shared ? 'live.emptyBody' : 'live.offBody')}</Text>
              </>
            )}
            {last && <Text style={styles.statusBody}>{t('live.follow')}</Text>}
          </View>
        )}

        {last && (
          <View style={[styles.current, active && styles.currentActive]}>
            <Text style={[styles.currentLabel, active && styles.onDark]}>{t(active ? 'live.now' : 'live.since')}</Text>
            <Text style={[styles.currentClock, active && styles.onDark]}>{clock(now - last.start)}</Text>
          </View>
        )}

        {offline && <Text style={styles.note}>{t('live.offline')}</Text>}
        {shared && last && (
          <Text style={styles.note}>{t('live.updated', { time: timeOfDay(shared.updatedAt) })}{'\n'}{t('live.updatedNote')}</Text>
        )}

        {last && <Text style={styles.sectionTitle}>{t('history')}</Text>}
        {session.map((c, i) => (
          <View key={c.id} style={styles.row}>
            <Text style={styles.rowTime}>{timeOfDay(c.start)}</Text>
            <Text style={styles.rowLength}>{c.end === null ? t('ongoing') : clock(c.end - c.start)}</Text>
            <Text style={styles.rowGap}>{i ? t('apart', { gap: clock(c.start - session[i - 1].start) }) : ''}</Text>
          </View>
        )).reverse()}

        <Text style={styles.disclaimer}>{t('live.disclaimer')}</Text>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.whenBtn} activeOpacity={0.8} onPress={() => setShowWhen(true)} accessibilityRole="button">
          <Text style={styles.whenBtnText}>{t('dontWait')}</Text>
        </TouchableOpacity>
      </View>
      <UrgentSheet visible={showWhen} onClose={() => setShowWhen(false)} forPartner />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: colors.background },
  header:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  headerTitle: { fontFamily: fonts.headline, fontSize: 17, color: colors.textPrimary },
  scroll:      { paddingHorizontal: spacing.md, paddingBottom: spacing.lg },
  loading:     { marginVertical: spacing.lg },

  status:        { backgroundColor: colors.lavender, borderRadius: radius.lg, padding: 16, gap: 4 },
  statusReached: { backgroundColor: colors.peach },
  statusTitle:   { fontFamily: fonts.headline, fontSize: 18, lineHeight: 25, color: colors.textPrimary },
  statusBody:    { fontSize: 14, color: colors.textPrimary, lineHeight: 20, marginTop: 4 },

  current:       { marginTop: spacing.sm, paddingVertical: spacing.md, alignItems: 'center', borderRadius: radius.lg, backgroundColor: colors.primaryLight },
  currentActive: { backgroundColor: colors.textPrimary },
  currentLabel:  { fontSize: 15, fontWeight: '700', color: colors.textPrimary, textAlign: 'center' },
  currentClock:  { fontFamily: fonts.headlineBold, fontSize: 46, lineHeight: 62, color: colors.textPrimary, fontVariant: ['tabular-nums'], textAlign: 'center' },
  onDark:        { color: '#fff' },

  note:         { fontSize: 13, lineHeight: 19, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.sm },
  sectionTitle: { fontFamily: fonts.headline, fontSize: 15, color: colors.textPrimary, marginTop: spacing.md, marginBottom: 4 },
  row:       { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 48, borderBottomWidth: 1, borderBottomColor: colors.border },
  rowTime:   { width: 76, fontSize: 14, color: colors.textSecondary, fontVariant: ['tabular-nums'] },
  rowLength: { width: 56, fontSize: 16, fontWeight: '700', color: colors.textPrimary, fontVariant: ['tabular-nums'] },
  rowGap:    { flex: 1, fontSize: 14, color: colors.textSecondary, fontVariant: ['tabular-nums'] },
  disclaimer: { fontSize: 12, color: colors.textSecondary, lineHeight: 17, textAlign: 'center', marginTop: spacing.md },

  footer:      { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.background },
  whenBtn:     { minHeight: 52, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.lavender, paddingHorizontal: spacing.sm },
  whenBtnText: { fontSize: 14, fontWeight: '700', color: colors.textPrimary, textAlign: 'center' },
})

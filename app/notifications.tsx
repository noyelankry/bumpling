import { useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useFocusEffect, useRouter, type Href } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { LoadFailed } from '../components/LoadFailed'
import { PenIcon } from '../components/PenIcon'
import { Text } from '../components/Text'
import type { Alert } from '../lib/alerts'
import { formatRelativeTime, lastSeenEntries, loadEntries, type Entry } from '../lib/brainDump'
import { getItemTitle } from '../lib/carePlan'
import { cravingIcon, lastSeenCravingPartner, loadCravingPartner } from '../lib/cravings'
import { useDirectionalIcon } from '../lib/i18n/useDirectionalIcon'
import { goBack } from '../lib/navigation'
import { formatDate, formatTimeLabel } from '../lib/pregnancy'
import type { ReminderSettings } from '../lib/reminderPlan'
import { loadReminderSettings, remindersSupported } from '../lib/reminders'
import { saveSeenAlerts, updateSeenAlerts } from '../lib/seenAlerts'
import { subscribeToTable } from '../lib/supabase'
import { colors, spacing, radius, fonts } from '../lib/theme'
import { useAlerts } from '../lib/useAlerts'
import { useCarePlan } from '../lib/useCarePlan'
import { redrawWidget } from '../lib/widget'

export default function NotificationsScreen() {
  const router = useRouter()
  const { t } = useTranslation('alerts')
  const { t: tReminders } = useTranslation('reminders')
  const { t: tCravings } = useTranslation('cravings')
  const { t: tBag } = useTranslation('bag')
  const { t: tCommon } = useTranslation('common')
  const { back, forward } = useDirectionalIcon()
  const plan = useCarePlan()
  const [entries, setEntries] = useState<Entry[] | null>(lastSeenEntries)
  const [settings, setSettings] = useState<ReminderSettings | null>(null)
  const [partnerName, setPartnerName] = useState(() => lastSeenCravingPartner()?.name ?? '')
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [fresh, setFresh] = useState<string[]>([])
  const { ready, alerts, unseen } = useAlerts(plan, entries, settings)

  useFocusEffect(useCallback(() => {
    const load = () => { loadEntries().then(all => { setEntries(all); setFailed(false); updateSeenAlerts(all) }, () => setFailed(true)) }
    load()
    loadReminderSettings().then(setSettings)
    return subscribeToTable('brain_dump_entries', load)
  }, [attempt]))

  useEffect(() => {
    if (plan.hasPregnancy && !plan.isPartnerView) loadCravingPartner().then(p => setPartnerName(p.name))
  }, [plan.hasPregnancy, plan.isPartnerView])

  // Listed means seen, but they stay marked as new until she leaves.
  useEffect(() => {
    if (!unseen.length) return
    setFresh(now => [...now, ...unseen])
    saveSeenAlerts(alerts.map(a => a.id)).then(redrawWidget)
  }, [unseen.join()])

  function words(alert: Alert): { title: string; detail?: string; when?: string } {
    switch (alert.kind) {
      case 'book': return { title: t('book', { count: alert.items.length }), detail: alert.items.map(getItemTitle).join('\n'), when: t('bookBy', { date: formatDate(alert.bookBy) }) }
      case 'visit': return { title: t(alert.today ? 'visitToday' : 'visitTomorrow'), detail: getItemTitle(alert.item), when: alert.time && t('at', { time: formatTimeLabel(alert.time) }) }
      case 'newWeek': return { title: tReminders('push.newWeekTitle', { week: alert.week }), detail: tReminders('push.newWeekBody') }
      case 'bag': return { title: tBag('alert'), detail: tBag('left', { count: alert.left }) }
      case 'craving': return { title: t('craving'), detail: alert.text, when: formatRelativeTime(alert.at.toISOString()) }
      case 'onTheWay': return { title: t('onTheWay', { name: partnerName || tCravings('yourPartner') }), detail: alert.text }
    }
  }

  function open(alert: Alert) {
    // Tabs are already open underneath; pushing would stack a second copy.
    if (alert.path === '/plan' || alert.path === '/(tabs)/cravings') router.dismissTo(alert.path as Href)
    else router.push(alert.path as Href)
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => goBack(router, '/')} hitSlop={8} accessibilityRole="button" accessibilityLabel={tCommon('back')}>
          <Ionicons name={back} size={26} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('title')}</Text>
        {remindersSupported ? (
          <TouchableOpacity onPress={() => router.push('/reminders')} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('settings')}>
            <Ionicons name="settings-outline" size={22} color={colors.textPrimary} />
          </TouchableOpacity>
        ) : <View style={{ width: 26 }} />}
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {!ready && (failed
          ? <LoadFailed title={t('loadFailed')} onRetry={() => { setFailed(false); setAttempt(n => n + 1) }} />
          : <ActivityIndicator color={colors.primary} style={styles.loading} />)}

        {ready && alerts.length === 0 && (
          <View style={styles.empty}>
            <Ionicons name="notifications-outline" size={34} color={colors.lavenderDeep} />
            <Text style={styles.emptyTitle}>{t('emptyTitle')}</Text>
            <Text style={styles.emptyBody}>{t('emptyBody')}</Text>
          </View>
        )}

        {alerts.map(alert => {
          const { title, detail, when } = words(alert)
          const isNew = fresh.includes(alert.id)
          const isCraving = alert.kind === 'craving' || alert.kind === 'onTheWay'
          return (
            <TouchableOpacity
              key={alert.id}
              style={styles.card}
              activeOpacity={0.7}
              onPress={() => open(alert)}
              accessibilityRole="button"
              accessibilityLabel={[isNew && t('new'), title, detail, when].filter(Boolean).join(', ')}
            >
              <View style={[styles.chip, isCraving && styles.chipCraving]}>
                {isCraving
                  ? <PenIcon name={cravingIcon(alert.text)} size={26} />
                  : <Ionicons name={alert.kind === 'newWeek' ? 'sparkles-outline' : alert.kind === 'bag' ? 'bag-handle-outline' : 'calendar-outline'} size={20} color={colors.primaryDark} />}
              </View>
              <View style={styles.words}>
                <View style={styles.titleRow}>
                  <Text style={styles.title}>{title}</Text>
                  {isNew && <View style={styles.newDot} />}
                </View>
                {!!detail && <Text style={styles.detail}>{detail}</Text>}
                {!!when && <Text style={styles.when}>{when}</Text>}
              </View>
              <Ionicons name={forward} size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          )
        })}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: colors.background },
  header:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  headerTitle: { fontFamily: fonts.headline, fontSize: 17, color: colors.textPrimary },
  scroll:      { paddingHorizontal: spacing.md, paddingTop: spacing.xs, paddingBottom: spacing.lg, gap: spacing.sm },
  loading:     { marginTop: spacing.lg },

  empty:      { alignItems: 'center', gap: spacing.xs, paddingTop: 72, paddingHorizontal: spacing.sm },
  emptyTitle: { fontFamily: fonts.headline, fontSize: 18, color: colors.textPrimary, textAlign: 'center' },
  emptyBody:  { fontSize: 14, lineHeight: 20, color: colors.textMuted, textAlign: 'center' },

  card:        { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  chip:        { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.peach },
  chipCraving: { backgroundColor: colors.lavender },
  words:       { flex: 1, gap: 2 },
  titleRow:    { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title:       { flexShrink: 1, fontSize: 15.5, fontWeight: '700', color: colors.textPrimary },
  newDot:      { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.urgent },
  detail:      { fontSize: 14, lineHeight: 20, color: colors.textPrimary },
  when:        { fontSize: 13, lineHeight: 18, color: colors.textMuted },
})

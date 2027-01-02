import { useCallback, useEffect, useState } from 'react'
import { AppState, ScrollView, StyleSheet, Switch, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useFocusEffect, useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { Text } from '../components/Text'
import TimeField from '../components/TimeField'
import { colors, spacing, radius, fonts } from '../lib/theme'
import { goBack } from '../lib/navigation'
import { currentRole } from '../lib/carePlan'
import { useDirectionalIcon } from '../lib/i18n/useDirectionalIcon'
import { askForNotifications, getPushStatus, type PushStatus } from '../lib/pushNotifications'
import { loadReminderSettings, remindersSupported, saveReminderSettings, syncReminders } from '../lib/reminders'
import { redrawWidget } from '../lib/widget'
import type { ReminderKind, ReminderSetting, ReminderSettings } from '../lib/reminderPlan'

const KINDS: ReminderKind[] = ['bookBy', 'appointments', 'newWeek']

export default function RemindersScreen() {
  const router = useRouter()
  const { t } = useTranslation('reminders')
  const { t: tCommon } = useTranslation('common')
  const { back } = useDirectionalIcon()
  const [settings, setSettings] = useState<ReminderSettings | null>(null)
  const [isPartner, setIsPartner] = useState(false)
  const [status, setStatus] = useState<PushStatus>('granted')

  useFocusEffect(useCallback(() => {
    if (!remindersSupported) return router.replace('/profile')
    Promise.all([currentRole(), loadReminderSettings()]).then(([role, saved]) => {
      setIsPartner(role === 'partner')
      setSettings(saved)
    })
  }, []))

  // Also on return, since the permission may have just changed in Settings.
  useEffect(() => {
    getPushStatus().then(setStatus)
    const appState = AppState.addEventListener('change', state => { if (state === 'active') getPushStatus().then(setStatus) })
    return () => appState.remove()
  }, [])

  async function allow() {
    setStatus(await askForNotifications())
    syncReminders()
  }

  function change(kind: ReminderKind, update: Partial<ReminderSetting>) {
    if (!settings) return
    const next = { ...settings, asked: true, [kind]: { ...settings[kind], ...update } }
    setSettings(next)
    saveReminderSettings(next).then(redrawWidget)
    if (update.on && status === 'askable') allow()
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => goBack(router, '/profile')} hitSlop={8} accessibilityRole="button" accessibilityLabel={tCommon('back')}>
          <Ionicons name={back} size={26} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('title')}</Text>
        <View style={{ width: 26 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {status !== 'granted' && status !== 'unsupported' && (
          <View style={styles.off}>
            <Text style={styles.name}>{t('offTitle')}</Text>
            <Text style={styles.detail}>{t(status === 'blocked' ? 'blockedBody' : 'offBody')}</Text>
            <TouchableOpacity style={styles.offBtn} activeOpacity={0.85} onPress={allow} accessibilityRole="button">
              <Text style={styles.offBtnText}>{t(status === 'blocked' ? 'openSettings' : 'allow')}</Text>
            </TouchableOpacity>
          </View>
        )}

        {settings && KINDS.map(kind => {
          const { on, time } = settings[kind]
          return (
            <View key={kind} style={styles.card}>
              <View style={styles.row}>
                <Text style={[styles.name, styles.grow]}>{t(`${kind}.name`)}</Text>
                <Switch value={on} onValueChange={value => change(kind, { on: value })} trackColor={{ true: colors.lavenderDeep, false: colors.border }} accessibilityLabel={t(`${kind}.name`)} />
              </View>
              <Text style={styles.detail}>{t(isPartner ? `partner.${kind}` : `${kind}.detail`)}</Text>
              {on && (
                <View style={[styles.row, styles.timeRow]}>
                  <Text style={[styles.timeLabel, styles.grow]}>{t(`${kind}.time`)}</Text>
                  <TimeField value={time} onChange={value => change(kind, { time: value })} label={t(`${kind}.time`)} />
                </View>
              )}
            </View>
          )
        })}

        {settings && <Text style={styles.note}>{t(isPartner ? 'partner.note' : 'note')}</Text>}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: colors.background },
  header:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  headerTitle: { fontFamily: fonts.headline, fontSize: 17, color: colors.textPrimary },
  scroll:      { paddingHorizontal: spacing.md, paddingTop: spacing.xs, paddingBottom: spacing.lg, gap: spacing.sm },

  off:        { padding: 16, borderRadius: radius.lg, backgroundColor: colors.peach },
  offBtn:     { minHeight: 48, marginTop: spacing.sm, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.textPrimary },
  offBtnText: { fontSize: 14, fontWeight: '700', color: '#fff', textAlign: 'center' },

  card:      { padding: 16, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  row:       { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  grow:      { flex: 1 },
  timeRow:   { minHeight: 44, marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border },
  name:      { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  detail:    { fontSize: 14, lineHeight: 20, color: colors.textSecondary, marginTop: 4 },
  timeLabel: { fontSize: 15, color: colors.textPrimary },
  note:      { fontSize: 13, lineHeight: 19, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.xs },
})

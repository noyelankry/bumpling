import { useEffect, useState } from 'react'
import { ActivityIndicator, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { Row, Section } from '../components/Settings'
import { Text } from '../components/Text'
import { useDirectionalIcon } from '../lib/i18n/useDirectionalIcon'
import { goBack } from '../lib/navigation'
import { EMPTY_PARTNER, loadPartner } from '../lib/partner'
import { hasAcceptedPartner } from '../lib/partnerInvite'
import { tryChange } from '../lib/saving'
import { colors, fonts, radius, spacing } from '../lib/theme'
import { stopUpdates } from '../lib/updates'

export default function StopUpdatesScreen() {
  const router = useRouter()
  const { t } = useTranslation('updates')
  const { t: tCommon } = useTranslation('common')
  const { back } = useDirectionalIcon()
  const [partner, setPartner] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const leave = () => goBack(router, '/profile')

  useEffect(() => {
    Promise.all([loadPartner().catch(() => EMPTY_PARTNER), hasAcceptedPartner()]).then(([{ name }, connected]) => {
      if (connected) setPartner(name.trim().split(/\s+/)[0])
    })
  }, [])

  async function stop() {
    setSaving(true)
    const stopped = await tryChange(stopUpdates().then(() => true))
    setSaving(false)
    if (stopped) router.dismissTo('/(tabs)')
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity onPress={leave} hitSlop={8} accessibilityRole="button" accessibilityLabel={tCommon('back')}>
          <Ionicons name={back} size={26} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.title} accessibilityRole="header">{t('stopTitle')}</Text>
        <Text style={styles.body}>{t('stopBody')}</Text>
        <Section title={t('stops')}>
          <Row icon="calendar" title={t('stopsWeeks')} />
          <Row icon="bell" title={t('stopsReminders')} />
          <Row icon="home" title={t('stopsWidget')} />
          {partner !== null && <Row icon="heart" title={partner ? t('stopsPartner', { name: partner }) : t('stopsPartnerNoName')} />}
        </Section>
        <Section title={t('stays')}>
          <Row icon="brain" title={t('staysList')} />
        </Section>
      </ScrollView>
      <View style={styles.footer}>
        <TouchableOpacity style={styles.stop} onPress={stop} disabled={saving} activeOpacity={0.85} accessibilityRole="button">
          {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.stopText}>{t('stop')}</Text>}
        </TouchableOpacity>
        <TouchableOpacity style={styles.notNow} onPress={leave} disabled={saving} accessibilityRole="button">
          <Text style={styles.notNowText}>{t('notNow')}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe:       { flex: 1, backgroundColor: colors.background },
  header:     { flexDirection: 'row', paddingHorizontal: 20, paddingVertical: spacing.sm },
  scroll:     { paddingHorizontal: 20, paddingBottom: spacing.md },
  title:      { fontFamily: fonts.headlineBold, fontSize: 25, lineHeight: 34, color: colors.textPrimary, marginTop: spacing.xs },
  body:       { fontSize: 15.5, lineHeight: 23, color: colors.textMuted, marginTop: spacing.xs, marginBottom: 22 },
  footer:     { paddingHorizontal: 20, paddingBottom: spacing.sm },
  stop:       { minHeight: 52, borderRadius: radius.pill, backgroundColor: colors.textPrimary, alignItems: 'center', justifyContent: 'center' },
  stopText:   { color: '#fff', fontSize: 16, fontWeight: '700' },
  notNow:     { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  notNowText: { color: colors.textPrimary, fontSize: 16, fontWeight: '700' },
})

// Today once updates are off. Says nothing about why, because the app can't know.
import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { colors, fonts, spacing } from '../lib/theme'
import { tryChange } from '../lib/saving'
import { resumeUpdates } from '../lib/updates'
import { BumplingLine } from './illustrations'
import { Row, Section } from './Settings'
import { Text } from './Text'

export function UpdatesOff({ isPartnerView, canResume }: { isPartnerView: boolean; canResume: boolean }) {
  const { t } = useTranslation('updates')
  const { t: tTabs } = useTranslation('tabs')
  const { t: tAppointments } = useTranslation('appointments')
  const router = useRouter()
  return (
    <View style={styles.page}>
      <BumplingLine size={84} />
      <Text style={styles.title} accessibilityRole="header">{t('offTitle')}</Text>
      <Text style={styles.body}>{t(isPartnerView ? 'offBodyPartner' : 'offBody')}</Text>
      <View style={styles.links}>
        <Section>
          {!isPartnerView && <Row icon="calendar" title={tAppointments('title')} onPress={() => router.push('/appointments')} />}
          <Row icon="brain" title={isPartnerView ? t('sharedNotes') : tTabs('brainDump')} onPress={() => router.navigate('/brain-dump')} />
          <Row icon="heart" title={tTabs('cravings')} onPress={() => router.navigate('/cravings')} />
        </Section>
      </View>
      {canResume && (
        <TouchableOpacity style={styles.resume} onPress={() => tryChange(resumeUpdates())} accessibilityRole="button">
          <Text style={styles.resumeText}>{t('resume')}</Text>
        </TouchableOpacity>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  page:       { alignItems: 'center', paddingTop: spacing.md },
  title:      { fontFamily: fonts.headline, fontSize: 24, lineHeight: 34, color: colors.textPrimary, textAlign: 'center', marginTop: spacing.sm },
  body:       { fontSize: 15, lineHeight: 22, color: colors.textMuted, textAlign: 'center', marginTop: 4, marginBottom: spacing.md, maxWidth: 290 },
  links:      { alignSelf: 'stretch' },
  resume:     { minHeight: 48, justifyContent: 'center', paddingHorizontal: spacing.md, marginTop: spacing.xs },
  resumeText: { fontSize: 15, fontWeight: '700', color: colors.accentText, textAlign: 'center' },
})

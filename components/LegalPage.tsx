import { View, TouchableOpacity, StyleSheet, ScrollView } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { Text } from './Text'
import { colors, spacing, radius, fonts } from '../lib/theme'
import { SUPPORT_EMAIL } from '../lib/support'
import { goBack } from '../lib/navigation'
import { legalSections, type LegalLine } from '../lib/legalText'
import { useDirectionalIcon } from '../lib/i18n/useDirectionalIcon'

function Line({ text, bullet }: LegalLine) {
  if (!bullet) return <Text style={styles.body}>{text}</Text>
  return (
    <View style={styles.bulletRow}>
      <View style={styles.bullet} />
      <Text style={[styles.body, styles.bulletText]}>{text}</Text>
    </View>
  )
}

export function LegalPage({ title, version, body }: { title: string; version?: string; body: string }) {
  const router = useRouter()
  const { t } = useTranslation('legal')
  const { t: tCommon } = useTranslation('common')
  const { back: backIcon } = useDirectionalIcon()

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => goBack(router, '/legal')} hitSlop={8} accessibilityRole="button" accessibilityLabel={tCommon('back')}>
          <Ionicons name={backIcon} size={22} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.pageTitle} accessibilityRole="header">{title}</Text>
        {version && <Text style={styles.version}>{version}</Text>}
        {legalSections(`${body}\n\n${t('contact', { email: SUPPORT_EMAIL })}`).map((section, i) => (
          <View key={i} style={section.heading ? styles.section : styles.intro}>
            {section.heading && <Text style={styles.heading} accessibilityRole="header">{section.heading}</Text>}
            {section.lines.map((line, j) => <Line key={j} {...line} />)}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header:  { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.xs, paddingTop: spacing.md },
  backBtn: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },

  scroll:    { paddingHorizontal: spacing.md, paddingBottom: 56 },
  pageTitle: { fontFamily: fonts.headlineBold, fontSize: 26, color: colors.textPrimary, lineHeight: 34, marginTop: spacing.xs },
  version:   { fontSize: 13, color: colors.textSecondary, lineHeight: 19, marginTop: 2 },

  intro:   { marginTop: spacing.md },
  section: { marginTop: spacing.lg, gap: 8 },
  heading: { fontSize: 17, fontWeight: '700', color: colors.textPrimary, lineHeight: 24 },
  body:    { fontSize: 15, color: colors.textPrimary, lineHeight: 23 },

  bulletRow:  { flexDirection: 'row', gap: 10 },
  bullet:     { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.primary, marginTop: 9 },
  bulletText: { flex: 1 },
})

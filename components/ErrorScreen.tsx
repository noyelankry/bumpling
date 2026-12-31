// Replaces the app after a crash while drawing a screen. Uses nothing that may itself have crashed.
import { useEffect, useState } from 'react'
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import type { ErrorBoundaryProps } from 'expo-router'
import i18next from '../lib/i18n'
import { resolveLanguage } from '../lib/i18n/languageStorage'
import { reportProblem } from '../lib/support'
import { reportCrash } from '../lib/crashReport'
import { colors, radius, spacing } from '../lib/theme'
import { BabyMark } from './illustrations'

export function ErrorScreen({ error, retry }: ErrorBoundaryProps) {
  const [language, setLanguage] = useState(i18next.language)
  const t = i18next.getFixedT(language, 'support')

  useEffect(() => {
    console.error(error)
    reportCrash(error)
    resolveLanguage().then(async saved => { await i18next.changeLanguage(saved); setLanguage(saved) }).catch(() => {})
  }, [error])

  return (
    <View style={styles.screen}>
      <BabyMark size={84} />
      <Text style={styles.title} accessibilityRole="header">{t('errorTitle')}</Text>
      <Text style={styles.body}>{t('errorBody')}</Text>
      <TouchableOpacity style={styles.retry} onPress={retry} accessibilityRole="button">
        <Text style={styles.retryText}>{t('tryAgain')}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.report} onPress={reportProblem} accessibilityRole="button">
        <Text style={styles.reportText}>{t('report')}</Text>
      </TouchableOpacity>
    </View>
  )
}

const styles = StyleSheet.create({
  screen:     { flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  title:      { fontSize: 22, fontWeight: '700', color: colors.textPrimary, textAlign: 'center', marginTop: spacing.md },
  body:       { fontSize: 15, lineHeight: 22, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.xs, maxWidth: 320 },
  retry:      { backgroundColor: colors.textPrimary, borderRadius: radius.md, minHeight: 52, minWidth: 220, alignItems: 'center', justifyContent: 'center', marginTop: spacing.lg, paddingHorizontal: spacing.lg },
  retryText:  { color: '#fff', fontWeight: '700', fontSize: 16 },
  report:     { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: spacing.xs, paddingHorizontal: spacing.md },
  reportText: { color: colors.textPrimary, fontSize: 15, fontWeight: '600', textDecorationLine: 'underline' },
})

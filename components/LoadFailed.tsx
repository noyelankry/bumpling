// Shown in place of what couldn't be loaded, so it never looks like there is nothing there.
import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { colors, fonts, radius, spacing } from '../lib/theme'
import { Text } from './Text'

export function LoadFailed({ title, onRetry }: { title: string; onRetry: () => void }) {
  const { t } = useTranslation('common')
  const { t: tSupport } = useTranslation('support')
  return (
    <View style={styles.card}>
      <Text style={styles.title} accessibilityRole="header">{title}</Text>
      <Text style={styles.body}>{t('changeFailedBody')}</Text>
      <TouchableOpacity style={styles.retry} onPress={onRetry} accessibilityRole="button">
        <Text style={styles.retryText}>{tSupport('tryAgain')}</Text>
      </TouchableOpacity>
    </View>
  )
}

const styles = StyleSheet.create({
  card:      { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.md, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  title:     { fontFamily: fonts.headline, fontSize: 16, color: colors.textPrimary, textAlign: 'center' },
  body:      { fontSize: 14, lineHeight: 20, color: colors.textSecondary, textAlign: 'center', marginTop: 4 },
  retry:     { minHeight: 48, minWidth: 180, backgroundColor: colors.textPrimary, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', marginTop: spacing.md, paddingHorizontal: spacing.md },
  retryText: { color: '#fff', fontWeight: '700', fontSize: 15 },
})

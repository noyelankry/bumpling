// A page with a back arrow, a large title and one line under it.
import type { ReactNode } from 'react'
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { Text } from './Text'
import { useDirectionalIcon } from '../lib/i18n/useDirectionalIcon'
import { colors, fonts, spacing } from '../lib/theme'

export function PlainPage({ title, sub, onBack, footer, children }: { title: string; sub?: string; onBack: () => void; footer?: ReactNode; children: ReactNode }) {
  const { t } = useTranslation('common')
  const { back } = useDirectionalIcon()
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('back')}>
          <Ionicons name={back} size={26} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.title} accessibilityRole="header">{title}</Text>
        {!!sub && <Text style={styles.sub}>{sub}</Text>}
        <View style={styles.content}>{children}</View>
      </ScrollView>
      {footer && <View style={styles.footer}>{footer}</View>}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe:    { flex: 1, backgroundColor: colors.background },
  header:  { flexDirection: 'row', paddingHorizontal: 20, paddingVertical: spacing.sm },
  scroll:  { paddingHorizontal: 20, paddingBottom: spacing.lg },
  title:   { fontFamily: fonts.headlineBold, fontSize: 25, lineHeight: 34, color: colors.textPrimary, marginTop: spacing.xs },
  sub:     { fontSize: 15.5, lineHeight: 23, color: colors.textMuted, marginTop: spacing.xs },
  content: { marginTop: 22 },
  footer:  { paddingHorizontal: 20, paddingBottom: spacing.sm },
})

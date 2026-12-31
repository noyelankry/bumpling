// Pieces shared by the timer and the partner's live view.
import { View, TouchableOpacity, StyleSheet, ScrollView, Modal } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { Text } from './Text'
import { colors, spacing, radius, fonts } from '../lib/theme'
import { getDateLocale } from '../lib/i18n/dateLocale'
import type { Stats } from '../lib/contractionRules'

const URGENT = ['water', 'bleeding', 'movement', 'preterm', 'long', 'feeling'] as const

export function clock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const two = (n: number) => String(n).padStart(2, '0')
  const h = Math.floor(total / 3600), m = Math.floor(total / 60) % 60, s = total % 60
  return h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`
}

export const timeOfDay = (at: number) =>
  new Date(at).toLocaleTimeString(getDateLocale(), { hour: '2-digit', minute: '2-digit' })

export function LastHour({ stats }: { stats: Stats }) {
  const { t } = useTranslation('contractions')
  const value = (ms: number | null) => (ms === null ? t('none') : clock(ms))
  return (
    <>
      <Text style={styles.statsTitle}>{t('lastHour')}</Text>
      <View style={styles.stats}>
        <Stat label={t('count', { count: stats.count })} value={String(stats.count)} />
        <Stat label={t('averageGap')} value={value(stats.averageGap)} />
        <Stat label={t('averageLength')} value={value(stats.averageLength)} />
      </View>
    </>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  )
}

/** The "Don't wait if…" list, worded for her or for her partner. */
export function UrgentSheet({ visible, onClose, forPartner, wardPhone }: { visible: boolean; onClose: () => void; forPartner?: boolean; wardPhone?: string }) {
  const { t } = useTranslation('contractions')
  const signs = forPartner ? 'live.urgent' : 'urgent'
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <SafeAreaView edges={['bottom']} style={styles.sheet}>
          <ScrollView contentContainerStyle={styles.sheetContent}>
            <Text style={styles.sheetTitle}>{t('urgentTitle')}</Text>
            <Text style={styles.sheetIntro}>{t('urgentIntro')}</Text>
            {URGENT.map(key => (
              <View key={key} style={styles.sign}>
                <Ionicons name="ellipse" size={8} color={colors.lavenderDeep} style={styles.bullet} />
                <Text style={styles.signText}>{t(`${signs}.${key}`)}</Text>
              </View>
            ))}
            <Text style={styles.emergency}>{t(`${signs}.emergency`)}</Text>
            <Text style={styles.signText}>{t(`${signs}.more`)}</Text>
            {!!wardPhone && <Text style={styles.signText} selectable>{t('wardNumber', { phone: wardPhone })}</Text>}
            <TouchableOpacity style={styles.close} accessibilityRole="button" onPress={onClose}>
              <Text style={styles.closeLabel}>{t('close')}</Text>
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  statsTitle: { fontSize: 13, fontWeight: '700', color: colors.textPrimary },
  stats:     { flexDirection: 'row', gap: spacing.xs, marginTop: 4 },
  stat:      { flex: 1 },
  statValue: { fontFamily: fonts.headline, fontSize: 26, lineHeight: 38, color: colors.textPrimary, fontVariant: ['tabular-nums'] },
  statLabel: { fontSize: 12.5, color: colors.textPrimary },
  backdrop:     { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(43,36,32,0.45)' },
  sheet:        { maxHeight: '88%', backgroundColor: colors.background, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl },
  sheetContent: { padding: spacing.md, gap: spacing.sm },
  sheetTitle:   { fontFamily: fonts.headlineBold, fontSize: 22, lineHeight: 30, color: colors.textPrimary },
  sheetIntro:   { fontSize: 14, color: colors.textSecondary },
  sign:         { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  bullet:       { marginTop: 7 },
  signText:     { flex: 1, fontSize: 15.5, color: colors.textPrimary, lineHeight: 21 },
  emergency:    { fontSize: 15, fontWeight: '700', color: colors.textPrimary, lineHeight: 21, backgroundColor: colors.peach, borderRadius: radius.md, padding: 14, overflow: 'hidden' },
  close:        { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.sm },
  closeLabel:   { fontSize: 14, fontWeight: '700', color: colors.textPrimary, textDecorationLine: 'underline', textAlign: 'center' },
})

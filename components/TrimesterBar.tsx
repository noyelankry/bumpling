// The whole pregnancy as one bar: three trimesters, today's place in it, and the due date.
import { StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { useLanguage } from '../lib/i18n/LanguageProvider'
import { addDays, formatDate, gestationalAge } from '../lib/pregnancy'
import { colors, fonts, radius, spacing } from '../lib/theme'
import { Text } from './Text'

const TERM_DAYS = 40 * 7
const TRIMESTERS = [{ from: 0, weeks: 14 }, { from: 14, weeks: 14 }, { from: 28, weeks: 12 }] as const
const NAMES = ['trimester1', 'trimester2', 'trimester3'] as const
const SHORT_NAMES = ['trimester1Short', 'trimester2Short', 'trimester3Short'] as const

export function TrimesterBar({ lmp, today }: { lmp: Date; today: Date }) {
  const { t } = useTranslation('plan')
  const { mirrorStyles } = useLanguage()
  const age = gestationalAge(lmp, today)
  const weeksIn = Math.min(40, age.totalDays / 7)
  const current = weeksIn < 14 ? 0 : weeksIn < 28 ? 1 : 2
  const daysLeft = TERM_DAYS - age.totalDays
  const due = formatDate(addDays(lmp, TERM_DAYS))

  return (
    <View style={styles.card}>
      <Text style={styles.week}>{t('summaryWeek', { weeks: age.weeks, days: age.days })}</Text>

      <View style={styles.row}>
        {TRIMESTERS.map((trimester, i) => {
          const filled = Math.max(0, Math.min(1, (weeksIn - trimester.from) / trimester.weeks))
          const place = `${filled * 100}%` as const
          return (
            <View key={trimester.from} style={[{ flex: trimester.weeks }, i === current && styles.above]}>
              <View style={styles.track}><View style={[styles.fill, { width: place }]} /></View>
              {i === current && <View style={[styles.marker, mirrorStyles ? { right: place, marginRight: -MARKER / 2 } : { left: place, marginLeft: -MARKER / 2 }]} />}
              <Text style={[styles.name, i === current && styles.nameCurrent]}>{t(i === current ? NAMES[i] : SHORT_NAMES[i])}</Text>
            </View>
          )
        })}
      </View>

      <View style={styles.dueRow}>
        <Text style={styles.due}>{t(daysLeft < 0 ? 'dueWas' : 'dueAround', { date: due })}</Text>
        <Text style={styles.left}>{daysLeft >= 7 ? t('weeksToGo', { count: Math.round(daysLeft / 7) }) : t('anyDayNow')}</Text>
      </View>
    </View>
  )
}

const MARKER = 22

const styles = StyleSheet.create({
  card: { backgroundColor: colors.sage, borderRadius: radius.xl, padding: 24, marginBottom: spacing.lg },
  week: { fontFamily: fonts.headline, fontSize: 21, color: colors.textPrimary, marginBottom: 18 },
  row:  { flexDirection: 'row', gap: 4 },
  above:  { zIndex: 1 },
  track:  { height: 11, borderRadius: radius.pill, backgroundColor: colors.card, overflow: 'hidden' },
  fill:   { height: 11, backgroundColor: colors.sageDeep },
  marker: { position: 'absolute', top: (11 - MARKER) / 2, width: MARKER, height: MARKER, borderRadius: MARKER / 2, backgroundColor: colors.primary, borderWidth: 4, borderColor: colors.card },
  name:        { fontSize: 12, color: colors.textMuted, marginTop: 10 },
  nameCurrent: { fontWeight: '700', color: colors.textPrimary },
  dueRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: spacing.sm, marginTop: 16 },
  due:    { fontSize: 13.5, fontWeight: '700', color: colors.textPrimary },
  left:   { fontSize: 13.5, color: colors.textMuted },
})

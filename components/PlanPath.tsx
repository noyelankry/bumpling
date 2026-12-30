// What's done, where she is, and what comes next, as one path down the page.
import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { getItemTitle, type CareItemWithCustom } from '../lib/carePlan'
import { useDirectionalIcon } from '../lib/i18n/useDirectionalIcon'
import { formatDate, formatDateRange, formatTimeLabel, formatWeekday, inOrder, type ComputedCareItem } from '../lib/pregnancy'
import { colors, fonts, radius, spacing } from '../lib/theme'
import { ItemIcon } from './ItemIcon'
import { Text } from './Text'

type Item = ComputedCareItem & CareItemWithCustom
const AT_LEAST = 3

/** Everything booked or due for booking, filled up with later ones. */
function ahead(items: Item[]): Item[] {
  const all = inOrder(items)
  const must = all.filter(i => i.status !== 'future')
  const later = all.filter(i => i.status === 'future').slice(0, Math.max(0, AT_LEAST - must.length))
  return all.filter(i => must.includes(i) || later.includes(i))
}

export function PlanPath({ items, isPartnerView }: { items: Item[]; isPartnerView: boolean }) {
  const router = useRouter()
  const { t } = useTranslation('plan')
  const { forward } = useDirectionalIcon()
  const done = items.filter(i => i.status === 'done' || i.status === 'past').length
  const next = ahead(items)
  const chevron = <Ionicons name={forward} size={18} color={colors.textSecondary} />

  return (
    <>
      <View style={styles.titleRow}>
        <Text style={styles.title}>{t('whatsAhead')}</Text>
        <TouchableOpacity style={styles.viewAll} hitSlop={10} onPress={() => router.push('/appointments')} accessibilityRole="button">
          <Text style={styles.viewAllText}>{t('viewAll')}</Text>
          <Ionicons name={forward} size={14} color={colors.primaryDark} />
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        {done > 0 && (
          <TouchableOpacity style={styles.step} activeOpacity={0.7} onPress={() => router.push('/appointments')} accessibilityRole="button">
            <View style={styles.rail}>
              <View style={[styles.dot, styles.dotFilled]}><Ionicons name="checkmark" size={18} color={colors.sageDeep} /></View>
              <View style={[styles.line, styles.lineDone]} />
            </View>
            <View style={[styles.body, styles.bodyOneLine]}><Text style={[styles.name, styles.nameDone]}>{t(isPartnerView ? 'doneSoFarPartner' : 'doneSoFar', { count: done })}</Text></View>
            <View style={styles.bodyOneLine}>{chevron}</View>
          </TouchableOpacity>
        )}

        <View style={[styles.step, next.length > 0 && styles.hereStep]}>
          <View style={styles.rail}>
            <View style={styles.hereGlow}><View style={styles.here} /></View>
            {next.length > 0 && <View style={styles.line} />}
          </View>
          <View style={styles.hereBody}><Text style={styles.hereText}>{t(isPartnerView ? 'youAreHerePartner' : 'youAreHere')}</Text></View>
        </View>

        {next.map((item, i) => {
          const booked = item.status === 'scheduled' && item.scheduledAt
          const last = i === next.length - 1
          return (
            <TouchableOpacity key={item.id} style={styles.step} activeOpacity={0.7} onPress={() => router.push(`/appointment/${item.id}`)} accessibilityRole="button">
              <View style={styles.rail}>
                <View style={[styles.dot, booked ? styles.dotFilled : styles.dotEmpty]}><ItemIcon id={item.id} size={18} color={booked ? colors.sageDeep : colors.textSecondary} /></View>
                {!last && <View style={styles.line} />}
              </View>
              <View style={[styles.body, last && styles.bodyLast]}>
                <Text style={styles.name}>{getItemTitle(item)}</Text>
                <Text style={[styles.when, item.status === 'actionable' && styles.whenBook]}>
                  {booked
                    ? t('bookedFor', { date: formatWeekday(booked) }) + (item.scheduledTimeLabel ? ` • ${formatTimeLabel(item.scheduledTimeLabel)}` : '')
                    : item.status === 'actionable' ? t('bookBy', { date: formatDate(item.bookBy) }) : formatDateRange(item.windowStart, item.windowEnd)}
                </Text>
                {!!booked && !!item.location && <Text style={styles.when}>{item.location}</Text>}
                {!!booked && !!item.prepNote && <Text style={styles.prep}>{item.prepNote}</Text>}
              </View>
              <View style={styles.chevron}>{chevron}</View>
            </TouchableOpacity>
          )
        })}
      </View>
    </>
  )
}

const DOT = 40

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xs },
  title:    { fontFamily: fonts.headline, fontSize: 17, color: colors.textPrimary },
  viewAll:     { flexDirection: 'row', alignItems: 'center', gap: 2 },
  viewAllText: { fontSize: 13, fontWeight: '700', color: colors.primaryDark },

  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 18, marginBottom: spacing.lg, borderWidth: 1, borderColor: colors.border, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 10, shadowOffset: { width: 0, height: 3 } },
  step: { flexDirection: 'row', gap: 14 },
  rail: { width: DOT, alignItems: 'center' },
  dot:  { width: DOT, height: DOT, borderRadius: DOT / 2, alignItems: 'center', justifyContent: 'center' },
  dotFilled: { backgroundColor: colors.sage },
  dotEmpty:  { borderWidth: 1.5, borderColor: colors.border },
  line:     { flex: 1, width: 2, minHeight: 14, marginVertical: 3, backgroundColor: colors.border },
  lineDone: { backgroundColor: colors.sageDeep },

  hereStep: { minHeight: 50 },
  hereGlow: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.peach, alignItems: 'center', justifyContent: 'center' },
  here:     { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.primary },
  hereBody: { minHeight: 30, justifyContent: 'center', alignSelf: 'flex-start', flex: 1 },
  hereText: { fontSize: 13.5, fontWeight: '700', color: colors.accentText },

  body:        { flex: 1, paddingBottom: 18 },
  bodyLast:    { paddingBottom: 0 },
  bodyOneLine: { minHeight: DOT, paddingBottom: 0, justifyContent: 'center', alignSelf: 'flex-start' },
  name:     { fontFamily: fonts.headline, fontSize: 15, color: colors.textPrimary },
  nameDone: { color: colors.textMuted },
  when:     { fontSize: 12.5, color: colors.textMuted, marginTop: 1 },
  whenBook: { fontWeight: '700', color: colors.urgent },
  prep:     { fontSize: 11.5, fontWeight: '600', color: colors.sageDeep, marginTop: 2 },
  chevron:  { height: DOT, justifyContent: 'center' },
})

import { useMemo, useRef } from 'react'
import { View, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native'
import { Text } from '../../components/Text'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { useScrollToTop } from '@react-navigation/native'
import { useTranslation } from 'react-i18next'
import { colors, spacing, radius, fonts } from '../../lib/theme'
import { AppointmentLists } from '../../components/AppointmentLists'
import { HeaderMark } from '../../components/HeaderMark'
import { ItemIcon } from '../../components/ItemIcon'
import { PlanPath } from '../../components/PlanPath'
import { TrimesterBar } from '../../components/TrimesterBar'
import { formatDate, formatDateRange, inOrder } from '../../lib/pregnancy'
import { useToday } from '../../lib/today'
import { computeCareItems, getItemTitle } from '../../lib/carePlan'
import { useCarePlan } from '../../lib/useCarePlan'
import { useDirectionalIcon } from '../../lib/i18n/useDirectionalIcon'

// Grouped by trimester (derived from the item's own window) rather than a
// per-id table, since the real test chart has 18+ items — a fixed table
// wouldn't scale, and trimester grouping is a genuinely useful visual cue.
const TRIMESTER_META = [
  { chipBg: colors.peach, iconColor: colors.primaryDark },
  { chipBg: colors.sage, iconColor: colors.sageDeep },
  { chipBg: colors.lavender, iconColor: colors.lavenderDeep },
] as const

function metaFor(windowStartWeek: number) {
  const trimester = windowStartWeek < 14 ? 0 : windowStartWeek < 28 ? 1 : 2
  return TRIMESTER_META[trimester]
}

export default function PlanScreen() {
  const list = useRef<ScrollView>(null)
  useScrollToTop(list)
  const today = useToday()
  const router = useRouter()
  const { t } = useTranslation('plan')
  const { t: tBag } = useTranslation('bag')
  const { t: tAppointments } = useTranslation('appointments')
  const { forward } = useDirectionalIcon()
  const { items, lmp, isPartnerView, hasPregnancy, hasItems, updates } = useCarePlan()

  const computed = useMemo(() => computeCareItems(items, lmp, today), [items, lmp, today])

  // Items whose booking window has fully closed, unscheduled — these no
  // longer have a meaningful "book by" date, so they're surfaced separately
  // (needsDecision below) instead of sorting to the top of "upcoming" forever.
  const needsDecision = computed.filter(i => i.status === 'missed')
  const toBook = inOrder(computed).filter(i => i.status === 'actionable')
  const attention = toBook.slice(0, 2)
  // A small number of stale items is still worth naming individually; a
  // bigger pile (e.g. joining the app mid-pregnancy) reads as overwhelming
  // one-by-one, so it collapses into a single reassuring summary instead.
  const needsDecisionGrouped = needsDecision.length > 2
  const somethingAbove = attention.length > 0 || needsDecision.length > 0

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        ref={list}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        alwaysBounceVertical={false}
      >

        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <HeaderMark />
            <Text style={styles.appName}>Tiny Fist Bump</Text>
          </View>
          <View style={styles.headerRight}>
            <TouchableOpacity style={styles.profileBtn} onPress={() => router.push('/profile')} accessibilityLabel={t('profileLabel')}>
              <Ionicons name="person-outline" size={20} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>
        </View>

        {updates === 'on' && <Text style={styles.title}>{t('title')}</Text>}

        {!(hasPregnancy && hasItems) ? (
          <View style={styles.loadingState}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : updates !== 'on' ? (
          <>
            <Text style={styles.title}>{tAppointments('title')}</Text>
            <AppointmentLists items={computed} bookedOnly />
          </>
        ) : (
        <>
        <TrimesterBar lmp={lmp} today={today} />

        {attention.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>{t('whatNeedsAttention')}</Text>
            <View style={{ gap: spacing.xs, marginBottom: spacing.lg }}>
              {attention.map(item => {
                const meta = metaFor(item.windowStartWeek)
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={styles.attentionCard}
                    activeOpacity={0.7}
                    onPress={() => router.push(`/appointment/${item.id}`)}
                  >
                    <View style={[styles.iconChip, { backgroundColor: meta.chipBg }]}>
                      <ItemIcon id={item.id} size={20} color={meta.iconColor} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.attentionTitle}>{getItemTitle(item)}</Text>
                      <Text style={styles.attentionMeta}>
                        {t('targetDates', { range: formatDateRange(item.windowStart, item.windowEnd) })}
                      </Text>
                      <Text style={styles.bookBy}>{t('bookBy', { date: formatDate(item.bookBy) })}</Text>
                    </View>
                    {!isPartnerView && (
                      <TouchableOpacity
                        activeOpacity={0.85}
                        style={styles.scheduleBtn}
                        onPress={() => router.push({ pathname: '/add-item', params: { id: item.id, title: getItemTitle(item), prepNote: item.prepNote ?? '', windowStart: item.windowStart.toISOString(), windowEnd: item.windowEnd.toISOString() } })}
                      >
                        <Text style={styles.scheduleBtnText}>{t('scheduleNow')}</Text>
                      </TouchableOpacity>
                    )}
                  </TouchableOpacity>
                )
              })}
            </View>
          </>
        )}

        {needsDecision.length > 0 && needsDecisionGrouped && (
          <TouchableOpacity
            style={styles.pastCheckupsCard}
            activeOpacity={0.7}
            onPress={() => router.push('/catch-up-review')}
          >
            <View style={styles.pastCheckupsIconChip}>
              <Ionicons name="heart-outline" size={20} color={colors.sageDeep} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.pastCheckupsTitle}>{t('pastCheckupsTitle')}</Text>
              <Text style={styles.pastCheckupsSub}>{t('pastCheckupsSub', { count: needsDecision.length })}</Text>
            </View>
            <Ionicons name={forward} size={18} color={colors.sageDeep} />
          </TouchableOpacity>
        )}

        {needsDecision.length > 0 && !needsDecisionGrouped && (
          <>
            <Text style={styles.sectionTitle}>{t('needsDecision')}</Text>
            <View style={{ gap: spacing.xs, marginBottom: spacing.lg }}>
              {needsDecision.map(item => (
                <TouchableOpacity
                  key={item.id}
                  style={styles.attentionCard}
                  activeOpacity={0.7}
                  onPress={() => router.push(`/appointment/${item.id}`)}
                >
                  <View style={[styles.iconChip, { backgroundColor: colors.neutralChip }]}>
                    <ItemIcon id={item.id} size={20} color={colors.neutralChipDeep} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.attentionTitle}>{getItemTitle(item)}</Text>
                    <Text style={styles.attentionMeta}>{t('windowPassed')}</Text>
                  </View>
                  <View style={styles.laterPill}>
                    <Text style={styles.laterPillText}>{t('needsDecisionPill')}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        {toBook.length === attention.length && (
          <View style={styles.reassuranceCard}>
            <View style={styles.reassuranceIconChip}>
              <Ionicons name="heart-outline" size={20} color={colors.sageDeep} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.reassuranceTitle}>{t(somethingAbove ? 'everythingElseWait' : isPartnerView ? 'nothingNeedsAttentionPartner' : 'nothingNeedsAttention')}</Text>
              <Text style={styles.reassuranceSub}>{t(somethingAbove ? 'reassuranceSub' : isPartnerView ? 'allCaughtUpSubPartner' : 'allCaughtUpSub')}</Text>
            </View>
          </View>
        )}

        <PlanPath items={computed} isPartnerView={isPartnerView} />

        {!isPartnerView && (
          <TouchableOpacity style={styles.addCustomCard} activeOpacity={0.7} onPress={() => router.push('/add-item')}>
            <View style={styles.addCustomIconChip}>
              <Ionicons name="add-circle-outline" size={22} color={colors.lavenderDeep} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.addCustomTitle}>{t('addCustomTitle')}</Text>
              <Text style={styles.addCustomSub}>{t('addCustomSub')}</Text>
            </View>
            <Ionicons name={forward} size={18} color={colors.textSecondary} />
          </TouchableOpacity>
        )}

        {isPartnerView && (
          <TouchableOpacity style={[styles.addCustomCard, styles.bagCard]} activeOpacity={0.7} onPress={() => router.push('/hospital-bag')} accessibilityRole="button">
            <View style={styles.addCustomIconChip}>
              <Ionicons name="bag-handle-outline" size={22} color={colors.lavenderDeep} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.addCustomTitle}>{tBag('title')}</Text>
              <Text style={styles.addCustomSub}>{tBag('cardSubPartner')}</Text>
            </View>
            <Ionicons name={forward} size={18} color={colors.textSecondary} />
          </TouchableOpacity>
        )}

        {/* TODO: gate behind age.weeks once past onboarding, e.g. >= 25. */}
        <TouchableOpacity
          style={styles.birthPrepCard}
          onPress={() => router.push(isPartnerView ? '/birth-preferences-summary' : '/prepare-for-birth')}
          activeOpacity={0.7}
          accessibilityRole="button"
        >
          <View style={styles.birthPrepIconChip}>
            <Ionicons name="heart-outline" size={22} color={colors.lavenderDeep} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.birthPrepTitle}>{t(isPartnerView ? 'birthPlanPartnerTitle' : 'prepareForBirth')}</Text>
            <Text style={styles.birthPrepSub}>{t(isPartnerView ? 'birthPlanPartnerSub' : 'prepareForBirthSub')}</Text>
          </View>
          <View style={styles.birthPrepBtn}>
            <Text style={styles.birthPrepBtnText}>{t(isPartnerView ? 'view' : 'explore')}</Text>
          </View>
        </TouchableOpacity>
        </>
        )}

      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: colors.background },
  scroll: { paddingHorizontal: spacing.md, paddingTop: 28, paddingBottom: 56 },
  loadingState: { paddingVertical: spacing.lg * 2, alignItems: 'center' },

  header:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  appName:    { fontSize: 24, fontWeight: '700', color: colors.textPrimary },
  profileBtn: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },

  title:    { fontFamily: fonts.headlineBold, fontSize: 28, color: colors.textPrimary, marginBottom: spacing.sm },

  sectionTitle: { fontFamily: fonts.headline, fontSize: 17, color: colors.textPrimary, marginBottom: spacing.xs },

  attentionCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.sm, borderWidth: 1, borderColor: colors.border, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 10, shadowOffset: { width: 0, height: 3 } },
  iconChip:      { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  attentionTitle: { fontFamily: fonts.headline, fontSize: 15, color: colors.textPrimary },
  attentionMeta:  { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  bookBy:         { fontSize: 12, fontWeight: '700', color: colors.urgent, marginTop: 3 },

  scheduleBtn:     { backgroundColor: colors.urgentBg, paddingHorizontal: spacing.sm, paddingVertical: 9, borderRadius: radius.pill },
  scheduleBtnText: { fontSize: 12.5, fontWeight: '700', color: colors.urgent },
  laterPill:       { backgroundColor: colors.neutralChip, paddingHorizontal: 10, paddingVertical: 8, borderRadius: radius.pill, maxWidth: 96 },
  laterPillText:   { fontSize: 10.5, fontWeight: '600', color: colors.neutralChipDeep, textAlign: 'center' },

  reassuranceCard:     { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.sage, borderRadius: radius.lg, padding: spacing.sm, marginBottom: spacing.lg },
  reassuranceIconChip: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  reassuranceTitle:    { fontFamily: fonts.headline, fontSize: 15, color: colors.textPrimary },
  reassuranceSub:      { fontSize: 12, color: colors.textPrimary, opacity: 0.65, marginTop: 2, lineHeight: 17 },

  pastCheckupsCard:     { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.sage, borderRadius: radius.lg, padding: spacing.sm, marginBottom: spacing.lg },
  pastCheckupsIconChip: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  pastCheckupsTitle:    { fontFamily: fonts.headline, fontSize: 15, color: colors.textPrimary },
  pastCheckupsSub:      { fontSize: 12, color: colors.textPrimary, opacity: 0.65, marginTop: 2, lineHeight: 17 },

  bagCard:           { marginBottom: spacing.sm },
  addCustomCard:     { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.sm, marginBottom: spacing.lg, borderWidth: 1, borderColor: colors.border, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 10, shadowOffset: { width: 0, height: 3 } },
  addCustomIconChip: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: colors.lavender, alignItems: 'center', justifyContent: 'center' },
  addCustomTitle:    { fontFamily: fonts.headline, fontSize: 15, color: colors.textPrimary },
  addCustomSub:      { fontSize: 12, color: colors.textSecondary, marginTop: 2, lineHeight: 16 },

  birthPrepCard:     { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.lavender, borderRadius: radius.lg, padding: spacing.sm, marginBottom: spacing.lg },
  birthPrepIconChip: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  birthPrepTitle:    { fontFamily: fonts.headline, fontSize: 15, color: colors.textPrimary },
  birthPrepSub:      { fontSize: 12, color: colors.textPrimary, opacity: 0.65, marginTop: 2, lineHeight: 16 },
  birthPrepBtn:      { backgroundColor: colors.card, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8 },
  birthPrepBtnText:  { fontSize: 12.5, fontWeight: '700', color: colors.lavenderDeep },
})

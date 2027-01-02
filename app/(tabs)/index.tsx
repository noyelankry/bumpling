import { useCallback, useRef, useState } from 'react'
import { View, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Platform } from 'react-native'
import { Image } from 'expo-image'
import { Text } from '../../components/Text'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { useRouter, useFocusEffect } from 'expo-router'
import { useScrollToTop } from '@react-navigation/native'
import { useTranslation } from 'react-i18next'
import { colors, spacing, radius, fonts } from '../../lib/theme'
import { HeaderMark } from '../../components/HeaderMark'
import { UpdatesOff } from '../../components/UpdatesOff'
import { BumpGrowth, FetusIllustration } from '../../components/illustrations'
import { PenIcon } from '../../components/PenIcon'
import { FruitCard } from '../../components/FruitCard'
import { gestationalAge, formatDate, nextUp } from '../../lib/pregnancy'
import { getDateLocale } from '../../lib/i18n/dateLocale'
import { useDirectionalIcon } from '../../lib/i18n/useDirectionalIcon'
import { useLanguage } from '../../lib/i18n/LanguageProvider'
import { useToday } from '../../lib/today'
import { computeCareItems, getItemTitle, currentRole, LAST_WEEK } from '../../lib/carePlan'
import { FIRST_ASK_WEEK, keepUpdates, keptUpdates } from '../../lib/updates'
import { useCarePlan } from '../../lib/useCarePlan'
import { useAlerts } from '../../lib/useAlerts'
import { updateSeenAlerts } from '../../lib/seenAlerts'
import { type Entry, loadEntries, formatRelativeTime } from '../../lib/brainDump'
import { subscribeToTable } from '../../lib/supabase'
import { cravingStatus, loadCravingPartner } from '../../lib/cravings'
import { syncShare, useSharedContractions } from '../../lib/contractionShare'
import { currentSession } from '../../lib/contractionRules'
import { bumpPhotosSupported, FIRST_BUMP_WEEK, loadBumpPhotos, loadBumpSettings, saveBumpSettings, type BumpPhoto } from '../../lib/bumpPhotos'
import { askForNotifications } from '../../lib/pushNotifications'
import { loadReminderSettings, remindersSupported, saveReminderSettings } from '../../lib/reminders'
import type { ReminderSetting, ReminderSettings } from '../../lib/reminderPlan'
import { FIRST_SIZE_WEEK } from '../../lib/babySize'
import { FIRST_FRUIT_WEEK, loadShowFruit } from '../../lib/fruit'
import { redrawWidget, updateWidgetCravings } from '../../lib/widget'
import { getWeeklyFact } from '../../lib/pregnancyContent'

export default function HomeScreen() {
  const list = useRef<ScrollView>(null)
  useScrollToTop(list)
  const today = useToday()
  const { t } = useTranslation('home')
  const { t: tContractions } = useTranslation('contractions')
  const { t: tBump } = useTranslation('bumpPhotos')
  const { t: tReminders } = useTranslation('reminders')
  const { t: tAlerts } = useTranslation('alerts')
  const { t: tUpdates } = useTranslation('updates')
  const { t: tSize } = useTranslation('babySize')
  const { isRTL, mirrorStyles, language } = useLanguage()
  const { forward } = useDirectionalIcon()
  const plan = useCarePlan()
  const { items, lmp, isPartnerView, hasPregnancy, updates } = plan
  const [entries, setEntries] = useState<Entry[] | null>(null)
  const brainDumpEntries = entries ?? []
  const [bumpWanted, setBumpWanted] = useState<boolean | null>(false)
  const [reminders, setReminders] = useState<ReminderSettings | null>(null)
  const [lastBump, setLastBump] = useState<BumpPhoto | null>(null)
  const [kept, setKept] = useState(true)
  const [showFruit, setShowFruit] = useState(false)
  const { shared } = useSharedContractions(isPartnerView)
  const router = useRouter()
  const notes = brainDumpEntries.filter(e => e.kind !== 'craving')
  const cravingsWaiting = brainDumpEntries.filter(e => e.kind === 'craving' && cravingStatus(e) === 'waiting')
  const age = gestationalAge(lmp, today)
  const weeklyFact = getWeeklyFact(age.weeks, language)

  useFocusEffect(useCallback(() => {
    currentRole().then(role => { if (role === 'partner') return; syncShare(); loadCravingPartner() })
    loadReminderSettings().then(setReminders)
    loadShowFruit().then(setShowFruit)
    keptUpdates().then(setKept)
    loadBumpSettings().then(s => setBumpWanted(s.wanted))
    loadBumpPhotos().then(all => setLastBump(all[all.length - 1] ?? null))
    const load = () => { loadEntries().then(all => { setEntries(all); updateWidgetCravings(all); updateSeenAlerts(all) }, () => {}) }
    load()
    return subscribeToTable('brain_dump_entries', load)
  }, []))

  const computed = computeCareItems(items, lmp, today)
  const inviteToReminders = remindersSupported && hasPregnancy && reminders?.asked === false
  const nextItem = nextUp(computed, new Date())
  const { unseen } = useAlerts(plan, entries, reminders)

  async function answerReminderInvite(yes: boolean) {
    if (!reminders) return
    const off = (setting: ReminderSetting) => ({ ...setting, on: false })
    const next = { ...reminders, asked: true, ...(!yes && { bookBy: off(reminders.bookBy), appointments: off(reminders.appointments) }) }
    setReminders(next)
    if (yes) await askForNotifications()
    await saveReminderSettings(next)
    redrawWidget()
  }

  function keepGoing() {
    setKept(true)
    keepUpdates()
  }

  function answerBumpInvite(wanted: boolean) {
    setBumpWanted(wanted)
    saveBumpSettings({ wanted })
    if (wanted) router.push('/bump-photos')
  }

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
            <TouchableOpacity style={styles.profileBtn} onPress={() => router.push('/notifications')} accessibilityRole="button" accessibilityLabel={unseen.length ? tAlerts('openNew', { count: unseen.length }) : tAlerts('open')}>
              <Ionicons name="notifications-outline" size={21} color={colors.textPrimary} />
              {unseen.length > 0 && <View style={styles.bellDot} />}
            </TouchableOpacity>
            <TouchableOpacity style={styles.profileBtn} onPress={() => router.push('/profile')} accessibilityLabel={t('profileLabel')}>
              <Ionicons name="person-outline" size={20} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>
        </View>

        {!hasPregnancy ? (
          <View style={styles.loadingState}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : updates !== 'on' ? (
          <UpdatesOff isPartnerView={isPartnerView} canResume={!isPartnerView && age.weeks <= LAST_WEEK} />
        ) : (
        <>
        <View style={styles.weekRow}>
          <View style={styles.weekTextCol}>
            <Text style={styles.eyebrow}>{t(isPartnerView ? 'partnerPregnant' : 'pregnant')}</Text>
            <Text style={[styles.heroNumber, isRTL && styles.heroNumberRTL]}>{age.weeks}</Text>
            <Text style={[styles.heroWeeksLabel, isRTL && styles.heroWeeksLabelRTL]}>{t('week', { count: age.weeks })}</Text>
            <View style={[styles.heroDaysLine, mirrorStyles && styles.heroDaysLineRTL]}>
              <Text>
                <Text style={styles.heroDaysAccent}>+{age.days}</Text>
                <Text style={styles.heroDaysText}> {t('day', { count: age.days })}</Text>
              </Text>
            </View>
          </View>
          {age.weeks >= FIRST_SIZE_WEEK ? (
            <TouchableOpacity style={styles.sizeBtn} activeOpacity={0.8} accessibilityRole="button" onPress={() => router.push({ pathname: '/baby-size', params: { week: age.weeks } })}>
              <FetusIllustration size={190} />
              <View style={styles.sizePill}>
                <Text style={styles.sizePillText}>{tSize('open')}</Text>
              </View>
            </TouchableOpacity>
          ) : <FetusIllustration size={190} />}
        </View>

        {!isPartnerView && !kept && age.weeks >= FIRST_ASK_WEEK && (
          <View style={[styles.bumpInvite, styles.askCard]}>
            <Text style={[styles.bumpTitle, styles.reminderTitle]}>{tUpdates('askTitle')}</Text>
            <Text style={styles.bumpBody}>{tUpdates('askBody')}</Text>
            <View style={styles.bumpButtons}>
              <TouchableOpacity style={styles.bumpNo} activeOpacity={0.8} accessibilityRole="button" onPress={keepGoing}>
                <Text style={styles.bumpNoText}>{tUpdates('askKeep')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.bumpNo} activeOpacity={0.8} accessibilityRole="button" onPress={() => router.push('/stop-updates')}>
                <Text style={styles.bumpNoText}>{tUpdates('askStop')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {!isPartnerView && age.weeks >= 36 && (
          <TouchableOpacity style={styles.brainDumpCard} activeOpacity={0.7} onPress={() => router.push('/contractions')}>
            <View style={styles.iconChip}>
              <Ionicons name="timer-outline" size={22} color={colors.primaryDark} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.brainDumpTitle}>{tContractions('homeTitle')}</Text>
              <Text style={styles.brainDumpSub}>{tContractions('homeSub')}</Text>
            </View>
            <Ionicons name={forward} size={18} color={colors.textSecondary} />
          </TouchableOpacity>
        )}

        {isPartnerView && shared && (age.weeks >= 36 || currentSession(shared.contractions, Date.now()).length > 0) && (
          <TouchableOpacity style={styles.brainDumpCard} activeOpacity={0.7} onPress={() => router.push('/contractions-live')} accessibilityRole="button">
            <View style={styles.iconChip}>
              <Ionicons name="timer-outline" size={22} color={colors.primaryDark} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.brainDumpTitle}>{tContractions('live.homeTitle')}</Text>
              <Text style={styles.brainDumpSub}>{tContractions(currentSession(shared.contractions, Date.now()).length ? 'live.homeActive' : 'live.homeQuiet')}</Text>
            </View>
            <Ionicons name={forward} size={18} color={colors.textSecondary} />
          </TouchableOpacity>
        )}

        <View style={styles.tipCard}>
          <Ionicons name="sparkles-outline" size={16} color={colors.lavenderDeep} style={{ marginTop: 2 }} />
          <Text style={styles.tipText}>
            <Text style={styles.tipTextBold}>{t('weeklyTipLabel')}</Text>
            {weeklyFact.text}
          </Text>
        </View>

        {showFruit && age.weeks >= FIRST_FRUIT_WEEK && <FruitCard week={age.weeks} />}

        {nextItem && (
          <TouchableOpacity
            style={styles.nextUpCard}
            activeOpacity={0.7}
            onPress={() => router.push(`/appointment/${nextItem.id}`)}
          >
            <View style={styles.nextUpTopRow}>
              <View style={styles.iconChip}>
                <Ionicons name="calendar-outline" size={20} color={colors.primaryDark} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.eyebrow}>{t('nextUp')}</Text>
                <Text style={styles.nextUpTitle}>{getItemTitle(nextItem)}</Text>
                {nextItem.status === 'actionable' && (
                  <Text style={styles.bookBy}>{t('bookBy', { date: formatDate(nextItem.bookBy) })}</Text>
                )}
              </View>
              <View style={styles.chevronBtn}>
                <Ionicons name={forward} size={18} color={colors.textPrimary} />
              </View>
            </View>

            <View style={styles.nextUpDivider} />

            <View style={styles.nextUpMetaRow}>
              <View style={styles.metaItem}>
                <Ionicons name="calendar-outline" size={14} color={colors.textSecondary} />
                <Text style={styles.metaText}>
                  {(nextItem.status === 'scheduled' && nextItem.scheduledAt ? nextItem.scheduledAt : nextItem.bookBy)
                    .toLocaleDateString(getDateLocale(), { month: 'short', day: 'numeric', year: 'numeric' })}
                </Text>
              </View>
              <View style={styles.metaDivider} />
              <View style={styles.metaItem}>
                <Ionicons name="location-outline" size={14} color={colors.textSecondary} />
                <Text style={styles.metaText}>{nextItem.location || t('careProvider')}</Text>
              </View>
            </View>
          </TouchableOpacity>
        )}

        {inviteToReminders && (
          <View style={styles.bumpInvite}>
            <Text style={[styles.bumpTitle, styles.reminderTitle]}>{tReminders(isPartnerView ? 'partner.inviteTitle' : 'inviteTitle')}</Text>
            <Text style={styles.bumpBody}>{tReminders(isPartnerView ? 'partner.inviteBody' : 'inviteBody')}</Text>
            <View style={styles.bumpButtons}>
              <TouchableOpacity style={styles.bumpNo} activeOpacity={0.8} accessibilityRole="button" onPress={() => answerReminderInvite(false)}>
                <Text style={styles.bumpNoText}>{tReminders('inviteNo')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.bumpYes} activeOpacity={0.85} accessibilityRole="button" onPress={() => answerReminderInvite(true)}>
                <Text style={styles.bumpYesText}>{tReminders('inviteYes')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {!isPartnerView && !inviteToReminders && bumpPhotosSupported && bumpWanted === null && age.weeks >= FIRST_BUMP_WEEK && (
          <View style={styles.bumpInvite}>
            <BumpGrowth width={150} />
            <Text style={styles.bumpTitle}>{tBump('inviteTitle')}</Text>
            <Text style={styles.bumpBody}>{tBump('inviteBody')}</Text>
            <View style={styles.bumpButtons}>
              <TouchableOpacity style={styles.bumpNo} activeOpacity={0.8} accessibilityRole="button" onPress={() => answerBumpInvite(false)}>
                <Text style={styles.bumpNoText}>{tBump('inviteNo')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.bumpYes} activeOpacity={0.85} accessibilityRole="button" onPress={() => answerBumpInvite(true)}>
                <Text style={styles.bumpYesText}>{tBump('inviteYes')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {!isPartnerView && bumpPhotosSupported && bumpWanted && (
          <TouchableOpacity style={styles.brainDumpCard} activeOpacity={0.7} accessibilityRole="button" onPress={() => router.push('/bump-photos')}>
            {lastBump ? <Image source={lastBump.uri} style={styles.bumpThumb} contentFit="cover" /> : (
              <View style={styles.iconChip}>
                <Ionicons name="camera-outline" size={22} color={colors.primaryDark} />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.brainDumpTitle}>{tBump('title')}</Text>
              <Text style={styles.brainDumpSub}>
                {tBump(lastBump && gestationalAge(lmp, new Date(lastBump.takenAt)).weeks >= age.weeks ? 'cardDone' : 'cardDue', { week: age.weeks })}
              </Text>
            </View>
            <Ionicons name={forward} size={18} color={colors.textSecondary} />
          </TouchableOpacity>
        )}

        {isPartnerView && cravingsWaiting.length > 0 && (
          <TouchableOpacity style={styles.brainDumpCard} activeOpacity={0.7} accessibilityRole="button" onPress={() => router.push('/cravings')}>
            <View style={styles.iconChip}>
              <PenIcon name="heart" size={24} color={colors.primaryDark} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.brainDumpTitle}>{t('cravingsWaiting', { count: cravingsWaiting.length })}</Text>
              <Text style={styles.brainDumpSub}>{t('lastAdded', { time: formatRelativeTime(cravingsWaiting[0].createdAt) })}</Text>
            </View>
            <Ionicons name={forward} size={18} color={colors.textSecondary} />
          </TouchableOpacity>
        )}

        {notes.length > 0 && (
          <TouchableOpacity
            style={styles.brainDumpCard}
            activeOpacity={0.7}
            onPress={() => router.push('/brain-dump')}
          >
            <View style={styles.iconChipLavender}>
              <PenIcon name="brain" size={24} color={colors.lavenderDeep} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.brainDumpTitle}>{t(isPartnerView ? 'partnerThingsOnMind' : 'thingsOnMind', { count: notes.length })}</Text>
              <Text style={styles.brainDumpSub}>{t('lastAdded', { time: formatRelativeTime(notes[0].createdAt) })}</Text>
            </View>
            <Ionicons name={forward} size={18} color={colors.textSecondary} />
          </TouchableOpacity>
        )}
        </>
        )}

      </ScrollView>
    </SafeAreaView>
  )
}

// iOS clips glyphs taller than their line, so native needs a roomier box pulled back into place.
const HERO_NUMBER_BOX = Platform.OS === 'web'
  ? { lineHeight: 92, marginTop: 4 }
  : { lineHeight: 134, marginTop: -17, marginBottom: -12 }

const styles = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: colors.background },
  scroll: { paddingHorizontal: spacing.md, paddingTop: 28, paddingBottom: 56 },
  loadingState: { paddingVertical: spacing.lg * 2, alignItems: 'center' },

  header:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
  headerLeft:  { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  appName:     { fontSize: 24, fontWeight: '700', color: colors.textPrimary },
  profileBtn:  { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },

  bellDot:     { position: 'absolute', top: 8, right: 9, width: 10, height: 10, borderRadius: 5, borderWidth: 1.5, borderColor: colors.background, backgroundColor: colors.urgent },

  eyebrow:       { fontSize: 12, fontWeight: '700', color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: 1 },

  weekRow:       { flexDirection: 'row', alignItems: 'center', gap: 2, marginBottom: spacing.md },
  weekTextCol:   { flex: 1 },
  sizeBtn:       { alignItems: 'center' },
  sizePill:      { minHeight: 36, justifyContent: 'center', paddingHorizontal: 16, marginTop: -22, borderRadius: radius.pill, backgroundColor: colors.textPrimary },
  sizePillText:  { fontSize: 13, fontWeight: '700', color: '#fff', textAlign: 'center' },

  // Digits have no inherent text direction, so "17" doesn't auto-align with
  // its Hebrew siblings the way real Hebrew letters do — needs an explicit
  // nudge or it sits flush left while "שבועות" sits flush right beside it.
  heroNumber:     { fontFamily: fonts.headlineBold, fontSize: 96, color: colors.textPrimary, ...HERO_NUMBER_BOX },
  heroNumberRTL:  { textAlign: 'right' },
  heroWeeksLabel: { fontFamily: fonts.headline, fontSize: 20, color: colors.textPrimary, marginTop: -10 },
  heroWeeksLabelRTL: { textAlign: 'right' },
  heroDaysLine:   { marginTop: 4, alignSelf: 'flex-start', marginLeft: 30 },
  heroDaysLineRTL: { marginLeft: 0, marginRight: 30 },
  heroDaysAccent: { fontFamily: fonts.headline, fontSize: 23, color: colors.primaryDark },
  heroDaysText:   { fontFamily: fonts.headline, fontSize: 20, color: colors.primaryDark },


  tipCard: { flexDirection: 'row', gap: 10, backgroundColor: colors.lavender, borderRadius: radius.xl, padding: spacing.sm, marginBottom: spacing.sm, alignItems: 'flex-start' },
  tipText: { flex: 1, fontSize: 13.5, color: colors.textPrimary, opacity: 0.8, lineHeight: 19 },
  tipTextBold: { fontWeight: '700', opacity: 1 },

  iconChip: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: colors.peach, alignItems: 'center', justifyContent: 'center' },
  iconChipLavender: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: colors.lavender, alignItems: 'center', justifyContent: 'center' },

  brainDumpCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.card, borderRadius: radius.xl, padding: spacing.sm, marginBottom: spacing.sm, borderWidth: 1, borderColor: colors.border, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 10, shadowOffset: { width: 0, height: 3 } },
  brainDumpTitle: { fontFamily: fonts.headline, fontSize: 15, color: colors.textPrimary },
  brainDumpSub:   { fontSize: 12, color: colors.textSecondary, marginTop: 2 },

  bumpInvite:  { backgroundColor: colors.peach, borderRadius: radius.xl, padding: spacing.md, marginBottom: spacing.sm, alignItems: 'center' },
  bumpTitle:   { fontFamily: fonts.headline, fontSize: 18, lineHeight: 25, color: colors.textPrimary, textAlign: 'center', marginTop: spacing.sm },
  reminderTitle: { marginTop: 0 },
  askCard:     { backgroundColor: colors.cream },
  bumpBody:    { fontSize: 14, lineHeight: 20, color: colors.textPrimary, textAlign: 'center', marginTop: 4 },
  bumpButtons: { alignSelf: 'stretch', flexDirection: 'row', gap: spacing.xs, marginTop: spacing.sm },
  bumpNo:      { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: colors.card },
  bumpNoText:  { fontSize: 14, fontWeight: '700', color: colors.textPrimary, textAlign: 'center' },
  bumpYes:     { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: colors.textPrimary },
  bumpYesText: { fontSize: 14, fontWeight: '700', color: '#fff', textAlign: 'center' },
  bumpThumb:   { width: 44, height: 56, borderRadius: radius.sm, backgroundColor: colors.peach },

  nextUpCard:    { backgroundColor: colors.card, borderRadius: radius.xl, padding: spacing.md, marginBottom: spacing.lg, borderWidth: 1, borderColor: colors.border, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 10, shadowOffset: { width: 0, height: 3 } },
  nextUpTopRow:  { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  nextUpTitle:   { fontFamily: fonts.headline, fontSize: 18, color: colors.textPrimary, marginTop: 3, lineHeight: 22 },
  bookBy:        { fontSize: 12.5, fontWeight: '600', color: colors.urgent, marginTop: 4 },
  chevronBtn:    { width: 34, height: 34, borderRadius: radius.pill, backgroundColor: colors.peach, alignItems: 'center', justifyContent: 'center' },

  nextUpDivider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.sm },

  nextUpMetaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  metaItem:      { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaDivider:   { width: 1, height: 12, backgroundColor: colors.border },
  metaText:      { fontSize: 12.5, fontWeight: '600', color: colors.textSecondary },
})

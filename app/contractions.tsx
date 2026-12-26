import { useCallback, useState } from 'react'
import { View, TouchableOpacity, StyleSheet, ScrollView, Modal, Alert, Animated, Platform, Share } from 'react-native'
import { Text } from '../components/Text'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter, useFocusEffect } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { colors, spacing, radius, fonts } from '../lib/theme'
import { goBack } from '../lib/navigation'
import { showAlert } from '../lib/alert'
import { getDateLocale } from '../lib/i18n/dateLocale'
import { useDirectionalIcon } from '../lib/i18n/useDirectionalIcon'
import { useBreathing } from '../lib/useBreathing'
import { gestationDays } from '../lib/carePlan'
import {
  EMPTY_PLAN, LONG_CONTRACTION_MS, currentSession, guidanceFor, statusFor, statsFor,
  loadContractions, saveContractions, loadContractionPlan, savedPartner, refreshPartner,
  type Contraction, type LinkedPartner, type Rule,
} from '../lib/contractions'

const URGENT = ['water', 'bleeding', 'movement', 'preterm', 'long', 'feeling'] as const
const DOUBLE_TAP_MS = 1000

function clock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const two = (n: number) => String(n).padStart(2, '0')
  const h = Math.floor(total / 3600), m = Math.floor(total / 60) % 60, s = total % 60
  return h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`
}

const approxMinutes = (ms: number) => String(Math.max(1, Math.round(ms / 60_000)))

export default function ContractionsScreen() {
  const router = useRouter()
  const { t } = useTranslation('contractions')
  const { t: tCommon } = useTranslation('common')
  const { back: backIcon, forward } = useDirectionalIcon()
  const [list, setList] = useState<Contraction[] | null>(null)
  const [plan, setPlan] = useState(EMPTY_PLAN)
  const [days, setDays] = useState<number | null>(null)
  const [partner, setPartner] = useState<LinkedPartner | null>(null)
  const [now, setNow] = useState(Date.now())
  const [editing, setEditing] = useState<string | null>(null)
  const [showWhen, setShowWhen] = useState(false)

  // Everything is computed from saved timestamps, so time spent closed or locked still counts.
  useFocusEffect(useCallback(() => {
    loadContractions().then(setList)
    loadContractionPlan().then(setPlan)
    gestationDays().then(setDays)
    savedPartner().then(setPartner).then(refreshPartner).then(setPartner)
    const timer = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(timer)
  }, []))

  const active = list?.find(c => c.end === null)
  const { inhale, scale } = useBreathing(!!active)

  if (!list) return <SafeAreaView style={styles.container} />

  const guidance = guidanceFor(plan, days)
  const status = statusFor(list, guidance, now)
  const stats = statsFor(list, now)
  const session = currentSession(list, now)
  const inSession = new Set(session.map(c => c.id))
  const earlier = list.filter(c => !inSession.has(c.id))
  const runningLong = !!active && now - active.start > LONG_CONTRACTION_MS
  const time = (at: number) => new Date(at).toLocaleTimeString(getDateLocale(), { hour: '2-digit', minute: '2-digit' })

  function commit(next: Contraction[]) {
    const sorted = [...next].sort((a, b) => a.start - b.start)
    setList(sorted)
    setNow(Date.now())
    saveContractions(sorted).catch(() => showAlert(t('error'), t('plan.saveFailed')))
  }

  function toggle() {
    const at = Date.now()
    if (!active) {
      const last = list![list!.length - 1]
      if (last?.end && at - last.end < DOUBLE_TAP_MS) return
      commit([...list!, { id: String(at), start: at, end: null }])
    } else if (at - active.start >= DOUBLE_TAP_MS) {
      change(active, { end: at })
    }
  }

  function change(item: Contraction, next: Partial<Contraction>) {
    commit(list!.map(c => (c.id === item.id ? { ...c, ...next } : c)))
  }

  function remove(item: Contraction) {
    commit(list!.filter(c => c.id !== item.id))
  }

  function fixForgottenStop(item: Contraction) {
    change(item, { end: item.start + 60_000 })
    setEditing(item.id)
  }

  function resize(item: Contraction, by: number) {
    const end = Math.min(Date.now(), Math.max(item.start + 5000, item.end! + by))
    change(item, { end })
  }

  function move(item: Contraction, by: number) {
    const length = item.end! - item.start
    const start = Math.min(item.start + by, Date.now() - length)
    change(item, { start, end: start + length })
  }

  function confirmClear() {
    if (Platform.OS === 'web') {
      if (window.confirm(`${t('clearTitle')}\n\n${t('clearBody')}`)) commit([])
      return
    }
    Alert.alert(t('clearTitle'), t('clearBody'), [
      { text: tCommon('cancel'), style: 'cancel' },
      { text: t('delete'), style: 'destructive', onPress: () => commit([]) },
    ])
  }

  async function messagePartner() {
    const lines = [t('message.start')]
    if (stats.averageGap !== null && stats.averageLength !== null) {
      lines.push(t('message.pattern', { gap: approxMinutes(stats.averageGap), length: approxLength(stats.averageLength) }))
    }
    if (stats.lastStart !== null) lines.push(t('message.last', { time: time(stats.lastStart) }))
    if (advise) {
      lines.push(t('message.help'))
      if (plan.wardPhone) lines.push(t('wardNumber', { phone: plan.wardPhone }))
    }
    try {
      await Share.share({ message: lines.join('\n') })
    } catch (error) {
      if ((error as Error)?.name !== 'AbortError') showAlert(t('error'), t('messageFailed'))
    }
  }

  function approxLength(ms: number) {
    const seconds = Math.round(ms / 5000) * 5
    return seconds >= 60 ? clock(seconds * 1000) : t('seconds', { n: seconds })
  }

  function describe({ everyMin, lastSec, forMin }: Rule) {
    const hours = t(forMin === 30 ? 'halfHour' : forMin === 60 ? 'hour' : 'twoHours')
    if (!lastSec) return t('ruleAnyLength', { every: everyMin, hours })
    return t('rule', { every: everyMin, last: lastSec === 60 ? t('minute') : t('seconds', { n: lastSec }), hours })
  }

  function message(): { title: string; body: string; advise: boolean } {
    const general = guidance.kind === 'rule' && guidance.source === 'general'
    const rule = guidance.kind === 'rule' ? describe(guidance.rule) : ''
    switch (status.kind) {
      case 'urgent':
        return status.reason === 'long'
          ? { title: t('status.long.title'), body: t(runningLong ? 'status.longRunning.body' : 'status.long.body'), advise: true }
          : { title: t('status.frequent.title'), body: t('status.frequent.body'), advise: true }
      case 'firstSigns': {
        const reason = guidance.kind === 'firstSigns' ? guidance.reason : 'condition'
        return { title: t(`status.${reason}.title`), body: t(`status.${reason}.body`), advise: true }
      }
      case 'matched':
        return { title: t('status.matched.title'), body: t(general ? 'status.matchedGeneral.body' : 'status.matched.body', { rule }), advise: true }
      case 'tracking':
        return { title: t('status.tracking.title'), body: t(general ? 'status.trackingGeneral.body' : 'status.tracking.body', { rule }), advise: false }
      case 'empty':
        return {
          title: t('status.empty.title'),
          body: guidance.kind === 'firstSigns' ? t(guidance.reason === 'preterm' ? 'beforePreterm' : 'beforeCondition') : t('status.empty.body'),
          advise: false,
        }
    }
  }

  // The partner is offered as company and help, never instead of the care team.
  function suggest(): string | null {
    if (status.kind === 'empty') return null
    if (!partner) return advise ? t('suggestAmbulance') : null
    if (partner.name) return t(advise ? 'suggestPartnerHelp' : 'suggestPartner', { name: partner.name })
    return t(advise ? 'suggestPartnerHelpUnnamed' : 'suggestPartnerUnnamed')
  }

  const { title, body, advise } = message()
  const suggestion = suggest()
  const messageLabel = partner?.name
    ? t('messageName', { name: partner.name, to: (/^[\u0590-\u05FF]/.test(partner.name) ? 'ל' : 'ל-') + partner.name })
    : t('messagePartner')
  const value = (ms: number | null) => (ms === null ? t('none') : clock(ms))

  function row(item: Contraction, previous?: Contraction) {
    const open = editing === item.id && item.end !== null
    return (
      <View key={item.id} style={styles.row}>
        <TouchableOpacity
          style={styles.rowTop}
          activeOpacity={0.6}
          disabled={item.end === null}
          onPress={() => setEditing(open ? null : item.id)}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
        >
          <Text style={styles.rowTime}>{time(item.start)}</Text>
          <Text style={styles.rowLength}>{item.end === null ? t('ongoing') : clock(item.end - item.start)}</Text>
          <Text style={styles.rowGap}>{previous ? t('apart', { gap: clock(item.start - previous.start) }) : ''}</Text>
          {item.end !== null && <Ionicons name={open ? 'chevron-up' : 'create-outline'} size={18} color={colors.textSecondary} />}
        </TouchableOpacity>
        {open && (
          <View style={styles.editor}>
            <Stepper label={t('length')} value={clock(item.end! - item.start)} less={t('less')} more={t('more')} onStep={d => resize(item, d * 10_000)} />
            <Stepper label={t('startTime')} value={time(item.start)} less={t('earlierTime')} more={t('laterTime')} onStep={d => move(item, d * 60_000)} />
            <TouchableOpacity style={styles.textBtn} accessibilityRole="button" onPress={() => remove(item)}>
              <Text style={[styles.textBtnLabel, { color: colors.urgent }]}>{t('delete')}</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    )
  }

  const rows = (items: Contraction[]) => items.map((c, i) => row(c, items[i - 1])).reverse()

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => goBack(router, '/(tabs)')} hitSlop={8} accessibilityLabel={tCommon('back')}>
          <Ionicons name={backIcon} size={26} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('title')}</Text>
        <TouchableOpacity onPress={() => router.push('/contraction-plan')} hitSlop={8} accessibilityLabel={t('planLabel')}>
          <Ionicons name="options-outline" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={[styles.status, advise && styles.statusAdvise]} accessibilityLiveRegion="polite">
          <Text style={styles.statusTitle}>{title}</Text>
          <Text style={styles.statusBody}>{body}</Text>
          {suggestion && <Text style={styles.statusBody}>{suggestion}</Text>}
          {advise && !!plan.wardPhone && <Text style={styles.statusPhone} selectable>{t('wardNumber', { phone: plan.wardPhone })}</Text>}
        </View>

        <View style={styles.buttonArea}>
          {active && <Animated.View style={[styles.ring, { transform: [{ scale }] }]} />}
          <TouchableOpacity
            style={[styles.button, active && styles.buttonActive]}
            activeOpacity={0.85}
            onPress={toggle}
            accessibilityRole="button"
            accessibilityLabel={t(active ? 'stop' : 'start')}
          >
            {active ? (
              <Text style={styles.buttonClock}>{clock(now - active.start)}</Text>
            ) : (
              <Ionicons name="play" size={44} color={colors.textPrimary} />
            )}
            <Text style={[styles.buttonText, active && styles.buttonTextActive]}>{t(active ? 'tapStop' : 'tapStart')}</Text>
          </TouchableOpacity>
        </View>

        {active ? (
          <View style={styles.activeActions}>
            <Text style={styles.breathe}>{t(inhale ? 'breatheIn' : 'breatheOut')}</Text>
            {runningLong && (
              <TouchableOpacity style={styles.textBtn} accessibilityRole="button" onPress={() => fixForgottenStop(active)}>
                <Text style={styles.textBtnLabel}>{t('forgotStop')}</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.textBtn} accessibilityRole="button" onPress={() => remove(active)}>
              <Text style={styles.textBtnLabel}>{t('cancelCurrent')}</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.since}>
            <Text style={styles.sinceLabel}>{t('sinceLast')}</Text>
            <Text style={styles.sinceClock}>{value(stats.lastStart === null ? null : now - stats.lastStart)}</Text>
          </View>
        )}

        <View style={styles.stats}>
          <Stat label={t('lastLength')} value={value(stats.lastLength)} />
          <Stat label={t('averageLength')} value={value(stats.averageLength)} />
          <Stat label={t('averageGap')} value={value(stats.averageGap)} />
        </View>
        <Text style={styles.statsNote}>{t('lastHour')}</Text>

        {plan.firstBirth === null && !plan.doctorRule && (
          <TouchableOpacity style={styles.setUp} activeOpacity={0.8} onPress={() => router.push('/contraction-plan')}>
            <View style={{ flex: 1 }}>
              <Text style={styles.setUpTitle}>{t('setUpTitle')}</Text>
              <Text style={styles.setUpBody}>{t('setUpBody')}</Text>
            </View>
            <Ionicons name={forward} size={20} color={colors.textSecondary} />
          </TouchableOpacity>
        )}

        {!!plan.doctorNotes && (
          <View style={styles.notes}>
            <Text style={styles.sectionTitle}>{t('plan.notes')}</Text>
            <Text style={styles.notesText}>{plan.doctorNotes}</Text>
          </View>
        )}

        {session.length > 0 && <Text style={styles.sectionTitle}>{t('history')}</Text>}
        {rows(session)}
        {earlier.length > 0 && <Text style={styles.sectionTitle}>{t('earlier')}</Text>}
        {rows(earlier)}
        {!partner && (
          <TouchableOpacity style={styles.textBtn} accessibilityRole="button" onPress={() => router.push('/profile')}>
            <Text style={styles.textBtnLabel}>{t('linkPartner')}</Text>
          </TouchableOpacity>
        )}
        {list.length > 0 && !active && (
          <TouchableOpacity style={styles.textBtn} accessibilityRole="button" onPress={confirmClear}>
            <Text style={styles.textBtnLabel}>{t('clear')}</Text>
          </TouchableOpacity>
        )}

        <Text style={styles.disclaimer}>{t('disclaimer')}</Text>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.whenBtn} activeOpacity={0.8} onPress={() => setShowWhen(true)} accessibilityRole="button">
          <Text style={styles.whenBtnText}>{t('whenToGo')}</Text>
        </TouchableOpacity>
        {partner && (
          <TouchableOpacity style={styles.messageBtn} activeOpacity={0.85} onPress={messagePartner} accessibilityRole="button" accessibilityLabel={messageLabel}>
            <Ionicons name="chatbubble-ellipses-outline" size={18} color="#fff" />
            <Text style={styles.messageBtnText}>{messageLabel}</Text>
          </TouchableOpacity>
        )}
      </View>

      <Modal visible={showWhen} transparent animationType="slide" onRequestClose={() => setShowWhen(false)}>
        <View style={styles.backdrop}>
          <SafeAreaView edges={['bottom']} style={styles.sheet}>
            <ScrollView contentContainerStyle={styles.sheetContent}>
              <Text style={styles.sheetTitle}>{t('urgentTitle')}</Text>
              <Text style={styles.sheetIntro}>{t('urgentIntro')}</Text>
              {URGENT.map(key => (
                <View key={key} style={styles.sign}>
                  <Ionicons name="ellipse" size={8} color={colors.lavenderDeep} style={styles.bullet} />
                  <Text style={styles.signText}>{t(`urgent.${key}`)}</Text>
                </View>
              ))}
              <Text style={styles.emergency}>{t('urgent.emergency')}</Text>
              {!!plan.wardPhone && <Text style={styles.signText} selectable>{t('wardNumber', { phone: plan.wardPhone })}</Text>}
              <TouchableOpacity style={styles.textBtn} accessibilityRole="button" onPress={() => setShowWhen(false)}>
                <Text style={styles.textBtnLabel}>{t('close')}</Text>
              </TouchableOpacity>
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>
    </SafeAreaView>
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

function Stepper({ label, value, less, more, onStep }: { label: string; value: string; less: string; more: string; onStep: (direction: 1 | -1) => void }) {
  return (
    <View style={styles.stepper}>
      <Text style={styles.stepperLabel}>{label}</Text>
      <TouchableOpacity style={styles.stepBtn} onPress={() => onStep(-1)} accessibilityLabel={`${label}: ${less}`}>
        <Ionicons name="remove" size={20} color={colors.textPrimary} />
      </TouchableOpacity>
      <Text style={styles.stepperValue}>{value}</Text>
      <TouchableOpacity style={styles.stepBtn} onPress={() => onStep(1)} accessibilityLabel={`${label}: ${more}`}>
        <Ionicons name="add" size={20} color={colors.textPrimary} />
      </TouchableOpacity>
    </View>
  )
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: colors.background },
  header:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  headerTitle: { fontFamily: fonts.headline, fontSize: 17, color: colors.textPrimary },
  scroll:      { paddingHorizontal: spacing.md, paddingBottom: spacing.lg },

  status:          { backgroundColor: colors.lavender, borderRadius: radius.lg, padding: 16 },
  statusAdvise:    { backgroundColor: colors.peach },
  statusTitle:     { fontFamily: fonts.headline, fontSize: 18, color: colors.textPrimary },
  statusBody:      { fontSize: 14, color: colors.textPrimary, lineHeight: 20, marginTop: 4 },
  statusPhone:     { fontSize: 15, fontWeight: '700', color: colors.textPrimary, marginTop: spacing.xs },

  button:           { width: 216, height: 216, borderRadius: 108, alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.primaryLight },
  buttonArea:       { alignSelf: 'center', marginTop: spacing.md },
  ring:             { position: 'absolute', width: 216, height: 216, borderRadius: 108, backgroundColor: colors.peachDeep },
  buttonActive:     { backgroundColor: colors.textPrimary },
  buttonClock:      { fontFamily: fonts.headlineBold, fontSize: 52, lineHeight: 72, color: '#fff', fontVariant: ['tabular-nums'] },
  buttonText:       { fontSize: 15, fontWeight: '700', color: colors.textPrimary, textAlign: 'center', paddingHorizontal: spacing.md },
  buttonTextActive: { color: '#fff' },

  activeActions: { minHeight: 76, marginTop: spacing.sm, justifyContent: 'center' },
  breathe:       { fontFamily: fonts.headline, fontSize: 20, lineHeight: 30, color: colors.textPrimary, textAlign: 'center' },
  since:         { minHeight: 76, marginTop: spacing.sm, alignItems: 'center', justifyContent: 'center' },
  sinceLabel:    { fontSize: 13, color: colors.textSecondary, textAlign: 'center' },
  sinceClock:    { fontFamily: fonts.headline, fontSize: 26, lineHeight: 38, color: colors.textPrimary, fontVariant: ['tabular-nums'], textAlign: 'center' },

  stats:     { flexDirection: 'row', gap: spacing.xs },
  stat:      { flex: 1, alignItems: 'center', backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingVertical: spacing.sm, paddingHorizontal: 4 },
  statValue: { fontFamily: fonts.headline, fontSize: 19, lineHeight: 28, color: colors.textPrimary, fontVariant: ['tabular-nums'], textAlign: 'center' },
  statLabel: { fontSize: 12, color: colors.textSecondary, textAlign: 'center' },
  statsNote: { fontSize: 12, color: colors.textSecondary, textAlign: 'center', marginTop: 6 },

  setUp:      { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.peach, borderRadius: radius.lg, padding: 16, marginTop: spacing.md },
  setUpTitle: { fontFamily: fonts.headline, fontSize: 15, color: colors.textPrimary },
  setUpBody:  { fontSize: 13, color: colors.textPrimary, lineHeight: 18, marginTop: 2 },
  notes:      { marginTop: spacing.xs },
  notesText:  { fontSize: 14, color: colors.textPrimary, lineHeight: 20 },

  sectionTitle: { fontFamily: fonts.headline, fontSize: 15, color: colors.textPrimary, marginTop: spacing.md, marginBottom: 4 },
  row:       { borderBottomWidth: 1, borderBottomColor: colors.border },
  rowTop:    { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 48 },
  rowTime:   { width: 76, fontSize: 14, color: colors.textSecondary, fontVariant: ['tabular-nums'] },
  rowLength: { width: 56, fontSize: 16, fontWeight: '700', color: colors.textPrimary, fontVariant: ['tabular-nums'] },
  rowGap:    { flex: 1, fontSize: 14, color: colors.textSecondary, fontVariant: ['tabular-nums'] },
  editor:    { paddingBottom: spacing.xs },

  stepper:      { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: 52 },
  stepperLabel: { flex: 1, fontSize: 14, color: colors.textPrimary },
  stepperValue: { minWidth: 76, fontSize: 15, fontWeight: '700', color: colors.textPrimary, textAlign: 'center', fontVariant: ['tabular-nums'] },
  stepBtn:      { width: 44, height: 44, borderRadius: radius.pill, backgroundColor: colors.neutralChip, alignItems: 'center', justifyContent: 'center' },

  textBtn:      { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.sm },
  textBtnLabel: { fontSize: 14, fontWeight: '700', color: colors.textPrimary, textDecorationLine: 'underline', textAlign: 'center' },
  disclaimer:   { fontSize: 12, color: colors.textSecondary, lineHeight: 17, textAlign: 'center', marginTop: spacing.md },

  footer:        { flexDirection: 'row', gap: spacing.xs, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.background },
  whenBtn:        { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.lavender, paddingHorizontal: spacing.sm },
  whenBtnText:    { fontSize: 14, fontWeight: '700', color: colors.textPrimary, textAlign: 'center' },
  messageBtn:    { flex: 1, minHeight: 52, flexDirection: 'row', gap: spacing.xs, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.textPrimary, paddingHorizontal: spacing.sm },
  messageBtnText: { flexShrink: 1, fontSize: 14, fontWeight: '700', color: '#fff', textAlign: 'center' },

  backdrop:     { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(43,36,32,0.45)' },
  sheet:        { maxHeight: '88%', backgroundColor: colors.background, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl },
  sheetContent: { padding: spacing.md, gap: spacing.sm },
  sheetTitle:   { fontFamily: fonts.headlineBold, fontSize: 22, lineHeight: 30, color: colors.textPrimary },
  sheetIntro:   { fontSize: 14, color: colors.textSecondary },
  sign:         { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  bullet:       { marginTop: 7 },
  signText:     { flex: 1, fontSize: 15.5, color: colors.textPrimary, lineHeight: 21 },
  emergency:    { fontSize: 15, fontWeight: '700', color: colors.textPrimary, lineHeight: 21, backgroundColor: colors.peach, borderRadius: radius.md, padding: 14, overflow: 'hidden' },
})

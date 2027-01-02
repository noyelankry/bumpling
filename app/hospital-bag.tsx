import { useCallback, useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, ActivityIndicator, LayoutAnimation, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { FistBumpIllustration } from '../components/illustrations'
import { LoadFailed } from '../components/LoadFailed'
import { PenIcon, type PenIconName } from '../components/PenIcon'
import { Text } from '../components/Text'
import { TextInput } from '../components/TextInput'
import { confirmAction } from '../lib/alert'
import { lastSeenBag, loadBag, newBagItem, removeBagItem, saveBagItem } from '../lib/bag'
import { BAG_SECTIONS, isPacked, leftToPack, type BagItem, type BagSection, type SuggestedId } from '../lib/bagItems'
import { currentRole, lastSeenRole } from '../lib/carePlan'
import { lastSeenCravingPartner, loadCravingPartner } from '../lib/cravings'
import { useLanguage } from '../lib/i18n/LanguageProvider'
import { useDirectionalIcon } from '../lib/i18n/useDirectionalIcon'
import { goBack } from '../lib/navigation'
import { tryChange } from '../lib/saving'
import { subscribeToTable } from '../lib/supabase'
import { colors, spacing, radius, fonts } from '../lib/theme'

const LOOK: Record<BagSection, { icon: PenIconName; color: string }> = {
  mom: { icon: 'bag', color: colors.peach },
  baby: { icon: 'onesie', color: colors.lavender },
  partner: { icon: 'backpack', color: colors.cream },
  last: { icon: 'clock', color: colors.neutralChip },
}
/** How long a ticked item stays in place, so a slip of the finger is easy to take back. */
const SETTLE_MS = 900

export default function HospitalBagScreen() {
  const router = useRouter()
  const { leaving } = useLocalSearchParams<{ leaving?: string }>()
  const { t, i18n } = useTranslation('bag')
  const { t: tCommon } = useTranslation('common')
  const { isRTL } = useLanguage()
  const { back } = useDirectionalIcon()
  const [items, setItems] = useState<BagItem[] | null>(lastSeenBag)
  const [isPartner, setIsPartner] = useState(() => lastSeenRole() === 'partner')
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [adding, setAdding] = useState(false)
  const [text, setText] = useState('')
  const [chosen, setChosen] = useState<BagSection | null>(leaving ? 'last' : null)
  const [editing, setEditing] = useState(false)
  const [showPacked, setShowPacked] = useState(false)
  const [settling, setSettling] = useState<string[]>([])
  const [partnerName, setPartnerName] = useState(() => lastSeenCravingPartner()?.name ?? '')
  const still = useRef(false)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const saving = useRef(0)
  const changes = useRef(0)

  const load = useCallback(() => {
    const before = changes.current
    loadBag().then(loaded => {
      setFailed(false)
      // An answer from before a tap would undo that tap on screen.
      if (!saving.current && before === changes.current) setItems(loaded)
    }, () => setFailed(true))
  }, [])

  useFocusEffect(useCallback(() => {
    load()
    currentRole().then(role => {
      setIsPartner(role === 'partner')
      if (role !== 'partner') loadCravingPartner().then(p => setPartnerName(p.name))
    })
    return subscribeToTable('checklist_items', load)
  }, [attempt]))

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(reduced => { still.current = reduced })
    return () => timers.current.forEach(clearTimeout)
  }, [])

  // Opens on the first bag with something left, and then stays where they are.
  useEffect(() => {
    if (items && !chosen) setChosen(BAG_SECTIONS.find(s => items.some(i => i.section === s && i.status === 'todo')) ?? 'mom')
  }, [items, chosen])

  const glide = () => { if (!still.current) LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut) }

  /** Shows the change at once, and takes it back if the server refuses it. */
  async function change(next: (now: BagItem[]) => BagItem[], undo: (now: BagItem[]) => BagItem[], save: Promise<void>) {
    saving.current++
    changes.current++
    setItems(now => now && next(now))
    const saved = await tryChange(save.then(() => true))
    saving.current--
    if (!saved) setItems(now => now && undo(now))
    if (!saving.current) load()
    return saved
  }

  function setStatus(item: BagItem, status: BagItem['status']) {
    const put = (value: BagItem['status']) => (now: BagItem[]) => now.map(i => (i.id === item.id ? { ...i, status: value } : i))
    change(put(status), put(item.status), saveBagItem({ ...item, status }))
  }

  function toggle(item: BagItem) {
    const pack = item.status !== 'packed'
    if (pack) {
      setSettling(now => [...now, item.id])
      timers.current.push(setTimeout(() => { glide(); setSettling(now => now.filter(id => id !== item.id)) }, SETTLE_MS))
    } else if (!settling.includes(item.id)) glide()
    setStatus(item, pack ? 'packed' : 'todo')
  }

  function choose(section: BagSection) {
    setChosen(section)
    setAdding(false)
    setShowPacked(false)
  }

  function add(section: BagSection) {
    const title = text.trim()
    if (!title) return setAdding(false)
    const item = newBagItem(section, title)
    setText('')
    const without = (now: BagItem[]) => now.filter(i => i.id !== item.id)
    change(now => [...now, item], without, saveBagItem(item)).then(saved => { if (!saved) setText(typed => typed || title) })
  }

  function remove(item: BagItem) {
    if (item.title === null) return setStatus(item, 'hidden')
    confirmAction({ title: t('removeTitle'), message: item.title, yes: t('delete'), no: tCommon('cancel') }, () => {
      change(now => now.filter(i => i.id !== item.id), now => [...now, item], removeBagItem(item.id))
    })
  }

  const nameOf = (item: BagItem) => item.title ?? t(`items.${item.id as SuggestedId}`)
  const noteOf = (item: BagItem) => (item.title === null && i18n.exists(`bag:notes.${item.id}`) ? String(t(`notes.${item.id}` as any)) : '')
  const isHers = (section: BagSection): section is 'mom' | 'partner' => section === 'mom' || section === 'partner'
  const named = (section: BagSection) => !isPartner && section === 'partner' && !!partnerName
  // Hebrew joins "for" onto a Hebrew name and hyphenates it before any other.
  const toName = /^[\u0590-\u05FF]/.test(partnerName) ? `ל${partnerName}` : `ל-${partnerName}`
  const cardTitle = (section: BagSection) => (named(section) ? partnerName : isPartner && isHers(section) ? t(`cardPartner.${section}`) : t(`card.${section}`))
  const heading = (section: BagSection) => (named(section) ? t('forName', { name: partnerName, to: toName }) : isPartner && isHers(section) ? t(`sectionPartner.${section}`) : t(`section.${section}`))

  const needed = (items ?? []).filter(i => i.status !== 'hidden')
  const packedCount = needed.filter(i => i.status === 'packed').length
  const allDone = isPacked(needed)
  const ready = !allDone && packedCount > 0 && leftToPack(needed) === 0
  const here = needed.filter(i => i.section === chosen)
  const isOpen = (item: BagItem) => editing || item.status !== 'packed' || settling.includes(item.id)
  const open = here.filter(isOpen)
  const packed = here.filter(i => !isOpen(i))
  const hidden = (items ?? []).filter(i => i.status === 'hidden' && i.section === chosen)

  function row(item: BagItem) {
    const done = item.status === 'packed'
    const note = noteOf(item)
    return (
      <View key={item.id} style={styles.row}>
        <TouchableOpacity
          style={styles.rowMain}
          activeOpacity={0.6}
          disabled={editing}
          onPress={() => toggle(item)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: done, disabled: editing }}
          accessibilityLabel={[nameOf(item), note].filter(Boolean).join('. ')}
        >
          <View style={[styles.tick, done && styles.tickDone]}>{done && <PenIcon name="check" size={20} color="#fff" />}</View>
          <View style={styles.rowWords}>
            <Text style={[styles.rowTitle, done && styles.rowTitleDone]}>{nameOf(item)}</Text>
            {!!note && !done && <Text style={styles.rowNote}>{note}</Text>}
          </View>
        </TouchableOpacity>
        {editing && (
          <TouchableOpacity style={styles.removeBtn} onPress={() => remove(item)} accessibilityRole="button" accessibilityLabel={t(item.title === null ? 'notNeeded' : 'remove', { item: nameOf(item) })}>
            <Ionicons name="close-circle" size={22} color={colors.neutralChipDeep} />
          </TouchableOpacity>
        )}
      </View>
    )
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.headerSide} onPress={() => goBack(router, '/(tabs)/plan')} hitSlop={8} accessibilityRole="button" accessibilityLabel={tCommon('back')}>
          <Ionicons name={back} size={26} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('title')}</Text>
        <TouchableOpacity style={[styles.headerSide, styles.headerEnd]} disabled={!items} onPress={() => { glide(); setEditing(on => !on) }} hitSlop={12} accessibilityRole="button">
          {items && <Text style={styles.editText}>{t(editing ? 'editDone' : 'edit')}</Text>}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {!items && (failed
          ? <LoadFailed title={t('loadFailed')} onRetry={() => { setFailed(false); setAttempt(n => n + 1) }} />
          : <ActivityIndicator color={colors.primary} style={styles.loading} />)}

        {items && chosen && (
          <>
            {allDone && <View style={styles.bump} accessible={false}><FistBumpIllustration /></View>}
            <Text style={[styles.progress, allDone && styles.progressDone]} accessibilityLiveRegion="polite">
              {allDone ? t('allDone') : ready ? t('ready') : t('progress', { done: packedCount, total: needed.length })}
            </Text>

            <View style={styles.bags}>
              {BAG_SECTIONS.map(section => {
                const inside = needed.filter(i => i.section === section)
                const done = isPacked(inside)
                const count = done ? t('countDone') : t('count', { done: inside.filter(i => i.status === 'packed').length, total: inside.length })
                return (
                  <TouchableOpacity
                    key={section}
                    style={[styles.bag, { backgroundColor: done ? colors.sage : LOOK[section].color }, chosen === section && styles.bagChosen]}
                    activeOpacity={0.8}
                    onPress={() => choose(section)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: chosen === section }}
                    accessibilityLabel={`${cardTitle(section)}, ${count}`}
                  >
                    <PenIcon name={LOOK[section].icon} size={34} />
                    <View style={styles.bagWords}>
                      <Text style={styles.bagTitle} numberOfLines={2}>{cardTitle(section)}</Text>
                      <View style={styles.bagCountRow}>
                        {done && <PenIcon name="check" size={15} color={colors.scheduledDot} />}
                        <Text style={[styles.bagCount, done && styles.bagCountDone]}>{count}</Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                )
              })}
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle} accessibilityRole="header">{heading(chosen)}</Text>
              {chosen === 'last' && <Text style={styles.sectionSub}>{t('lastSub')}</Text>}
              {isPacked(here) && open.length === 0 && <Text style={styles.sectionSub}>{t('bagDone')}</Text>}
              {open.map(row)}
              {adding ? (
                <View style={styles.addRow}>
                  <TextInput
                    style={[styles.input, isRTL && styles.inputRTL]}
                    value={text}
                    onChangeText={setText}
                    onSubmitEditing={() => add(chosen)}
                    submitBehavior="submit"
                    returnKeyType="done"
                    autoFocus
                    maxLength={200}
                    placeholder={t('addPlaceholder')}
                    placeholderTextColor={colors.textSecondary}
                    accessibilityLabel={t('addPlaceholder')}
                  />
                  <TouchableOpacity style={styles.addBtn} onPress={() => add(chosen)} accessibilityRole="button" accessibilityLabel={t('addButton')}>
                    <Ionicons name="checkmark" size={20} color="#fff" />
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity style={styles.addOpen} onPress={() => { setText(''); setAdding(true) }} accessibilityRole="button" accessibilityLabel={t('add')}>
                  <View style={styles.addIcon}><Ionicons name="add" size={20} color={colors.accentText} /></View>
                  <Text style={styles.addText}>{t('add')}</Text>
                </TouchableOpacity>
              )}

              {packed.length > 0 && (
                <View style={styles.fold}>
                  <TouchableOpacity style={styles.foldHead} onPress={() => { glide(); setShowPacked(on => !on) }} accessibilityRole="button" accessibilityState={{ expanded: showPacked }} accessibilityLabel={`${t('packedTitle')} (${packed.length})`}>
                    <Text style={styles.foldTitle}>{`${t('packedTitle')} (${packed.length})`}</Text>
                    <Ionicons name={showPacked ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
                  </TouchableOpacity>
                  {showPacked && packed.map(row)}
                </View>
              )}

              {editing && hidden.length > 0 && (
                <View style={styles.fold}>
                  <Text style={[styles.foldTitle, styles.hiddenTitle]}>{t('hiddenTitle')}</Text>
                  {hidden.map(item => (
                    <View key={item.id} style={styles.hiddenRow}>
                      <Text style={styles.hiddenText}>{nameOf(item)}</Text>
                      <TouchableOpacity style={styles.restoreBtn} onPress={() => setStatus(item, 'todo')} accessibilityRole="button" accessibilityLabel={t('restoreItem', { item: nameOf(item) })}>
                        <Text style={styles.addText}>{t('restore')}</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}
            </View>

            <Text style={styles.intro}>{t('intro')}</Text>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: colors.background },
  header:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  headerSide:  { minWidth: 56, alignItems: 'flex-start' },
  headerEnd:   { alignItems: 'flex-end' },
  headerTitle: { fontFamily: fonts.headline, fontSize: 17, color: colors.textPrimary },
  editText:    { fontSize: 15, fontWeight: '700', color: colors.accentText },
  scroll:      { paddingHorizontal: spacing.md, paddingTop: spacing.xs, paddingBottom: 56 },
  loading:     { marginTop: spacing.lg },

  bump:         { width: 150, height: 169, alignSelf: 'center' },
  progress:     { fontSize: 14, color: colors.textMuted, marginBottom: spacing.sm },
  progressDone: { fontFamily: fonts.headline, fontSize: 18, color: colors.textPrimary, textAlign: 'center' },

  bags:         { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: spacing.sm },
  bag:          { flexGrow: 1, flexBasis: '45%', minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.lg, borderWidth: 1.5, borderColor: 'transparent' },
  bagChosen:    { borderColor: colors.textPrimary },
  bagWords:     { flex: 1 },
  bagTitle:     { fontFamily: fonts.headline, fontSize: 15, lineHeight: 20, color: colors.textPrimary },
  bagCountRow:  { flexDirection: 'row', alignItems: 'center', gap: 3 },
  bagCount:     { fontSize: 13, color: colors.textMuted },
  bagCountDone: { fontWeight: '700', color: colors.scheduledDot },

  card:         { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 6 },
  sectionTitle: { fontFamily: fonts.headline, fontSize: 17, color: colors.textPrimary, marginBottom: 4 },
  sectionSub:   { fontSize: 13, lineHeight: 18, color: colors.textMuted, marginBottom: 4 },
  intro:        { fontSize: 13, lineHeight: 19, color: colors.textMuted, textAlign: 'center', marginTop: spacing.sm },

  row:          { flexDirection: 'row', alignItems: 'center' },
  rowMain:      { flex: 1, minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 8 },
  tick:         { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, borderColor: colors.neutralChipDeep, alignItems: 'center', justifyContent: 'center' },
  tickDone:     { borderColor: colors.sageDeep, backgroundColor: colors.sageDeep },
  rowWords:     { flex: 1 },
  rowTitle:     { fontSize: 16, lineHeight: 22, color: colors.textPrimary },
  rowTitleDone: { color: colors.textMuted, textDecorationLine: 'line-through' },
  rowNote:      { fontSize: 13, lineHeight: 18, color: colors.textMuted },
  removeBtn:    { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginEnd: -10 },

  addOpen:  { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  addIcon:  { width: 26, alignItems: 'center' },
  addText:  { fontSize: 14.5, fontWeight: '700', color: colors.accentText },
  addRow:   { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingVertical: 6 },
  input:    { flex: 1, minHeight: 44, paddingHorizontal: 14, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, fontSize: 16, color: colors.textPrimary },
  inputRTL: { textAlign: 'right' },
  addBtn:   { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.textPrimary },

  fold:        { borderTopWidth: 1, borderTopColor: colors.border, marginTop: 4 },
  foldHead:    { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  foldTitle:   { fontSize: 14, fontWeight: '700', color: colors.textMuted },
  hiddenTitle: { marginTop: spacing.sm },
  hiddenRow:   { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  hiddenText:  { flex: 1, fontSize: 14.5, color: colors.textMuted },
  restoreBtn:  { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.xs },
})

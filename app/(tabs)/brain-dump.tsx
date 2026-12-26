import { useCallback, useState } from 'react'
import { View, StyleSheet, TouchableOpacity, TextInput, ScrollView, Alert, Platform } from 'react-native'
import { Text } from '../../components/Text'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter, useFocusEffect } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { colors, spacing, radius, fonts } from '../../lib/theme'
import { BabyMark } from '../../components/illustrations'
import { useAutoScrollEnabled } from '../../lib/useAutoScrollEnabled'
import { useLanguage } from '../../lib/i18n/LanguageProvider'
import {
  type Entry, type EntryKind, type Filter,
  loadEntries, addEntry, toggleDone, toggleSharedWithPartner, removeEntry, deleteAllEntries,
  groupByDay, formatEntryTime, formatEntryDay, filterGroupOf,
} from '../../lib/brainDump'
import { currentRole } from '../../lib/carePlan'
import { loadSharedNotes, type SharedNote } from '../../lib/partnerView'
import { subscribeToTable } from '../../lib/supabase'
import { showAlert } from '../../lib/alert'
import { enablePush, getPushStatus, type PushStatus } from '../../lib/pushNotifications'

type IoniconsName = React.ComponentProps<typeof Ionicons>['name']

const KIND_ICON: Record<EntryKind, { icon: IoniconsName; color: string }> = {
  thought: { icon: 'bulb-outline', color: colors.creamDeep },
  doctor: { icon: 'medical-outline', color: colors.lavenderDeep },
  craving: { icon: 'ice-cream-outline', color: colors.primary },
}

export default function BrainDumpScreen() {
  const router = useRouter()
  const { t } = useTranslation('brainDump')
  const { isRTL, mirrorStyles } = useLanguage()
  const KIND_META: Record<EntryKind, { icon: IoniconsName; color: string; label: string }> = {
    thought: { ...KIND_ICON.thought, label: t('kindThought') },
    doctor: { ...KIND_ICON.doctor, label: t('kindDoctor') },
    craving: { ...KIND_ICON.craving, label: t('kindCraving') },
  }
  const FILTERS: { key: Filter; label: string }[] = [
    { key: 'all', label: t('filterAll') },
    { key: 'doctor', label: t('filterDoctor') },
    { key: 'personal', label: t('filterPersonal') },
  ]
  // A new one each day rather than every render — "tip of the day" should
  // feel stable if she checks back a few times, not reshuffle on every tap.
  const partnerTips = t('partnerTips', { returnObjects: true }) as string[]
  const partnerTip = partnerTips[Math.floor(Date.now() / 86400000) % partnerTips.length]
  const autoScroll = useAutoScrollEnabled()
  const [entries, setEntries] = useState<Entry[]>([])
  const [text, setText] = useState('')
  const [kind, setKind] = useState<EntryKind>('thought')
  const [cravingText, setCravingText] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [isPartnerView, setIsPartnerView] = useState(false)
  const [sharedNotes, setSharedNotes] = useState<SharedNote[]>([])
  const [pushStatus, setPushStatus] = useState<PushStatus>('unsupported')

  useFocusEffect(useCallback(() => {
    let unsubscribe: (() => void) | undefined
    currentRole().then(role => {
      const partner = role === 'partner'
      setIsPartnerView(partner)
      if (partner) {
        getPushStatus().then(setPushStatus)
        loadSharedNotes().then(setSharedNotes)
        // Mom may share/unshare a note while her partner is sitting on this
        // screen — push the change instead of waiting for the next focus.
        unsubscribe = subscribeToTable('brain_dump_entries', () => { loadSharedNotes().then(setSharedNotes) })
      } else {
        load()
      }
    })
    return () => unsubscribe?.()
  }, []))

  async function handleEnablePush() {
    const { status, registered } = await enablePush()
    setPushStatus(status)
    if (status === 'granted' && !registered) showAlert(t('pushErrorTitle'), t('pushErrorBody'))
  }

  async function load() {
    setEntries(await loadEntries())
  }

  async function quickAdd() {
    const trimmed = text.trim()
    if (!trimmed) return
    setEntries(await addEntry(entries, { text: trimmed, kind }))
    setText('')
  }

  async function quickAddCraving() {
    const trimmed = cravingText.trim()
    if (!trimmed) return
    setEntries(await addEntry(entries, { text: trimmed, kind: 'craving' }))
    setCravingText('')
  }

  async function handleToggleDone(id: string) {
    setEntries(await toggleDone(entries, id))
  }

  async function handleToggleShared(id: string) {
    setEntries(await toggleSharedWithPartner(entries, id))
  }

  function confirmDelete(id: string) {
    const doDelete = async () => setEntries(await removeEntry(entries, id))
    if (Platform.OS === 'web') {
      if (window.confirm(t('deleteEntryTitle'))) doDelete()
      return
    }
    Alert.alert(t('deleteEntryTitle'), '', [
      { text: t('cancel'), style: 'cancel' },
      { text: t('delete'), style: 'destructive', onPress: doDelete },
    ])
  }

  function handleMenu() {
    const doClear = async () => {
      if (await deleteAllEntries()) setEntries([])
      else showAlert(t('clearAllError'))
    }
    if (Platform.OS === 'web') {
      if (window.confirm(`${t('clearAllConfirm')}\n\n${t('clearAllWarning')}`)) doClear()
      return
    }
    const confirmClear = () => Alert.alert(t('clearAllConfirm'), t('clearAllWarning'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('delete'), style: 'destructive', onPress: doClear },
    ])
    Alert.alert(t('menuTitle'), undefined, [
      { text: t('clearAll'), style: 'destructive', onPress: confirmClear },
      { text: t('cancel'), style: 'cancel' },
    ])
  }

  // Cravings live in their own section below, not the day-grouped list —
  // otherwise a fun, time-sensitive "I want pickles" entry would get buried
  // among reflections and doctor questions instead of standing out.
  const myCravings = entries.filter(e => e.kind === 'craving').sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const nonCravingEntries = entries.filter(e => e.kind !== 'craving')

  const counts = {
    all: nonCravingEntries.length,
    doctor: nonCravingEntries.filter(e => e.kind === 'doctor').length,
    personal: nonCravingEntries.filter(e => filterGroupOf(e.kind) === 'personal').length,
  }

  const filtered = nonCravingEntries.filter(e => filter === 'all' || filterGroupOf(e.kind) === filter)
  const sorted = [...filtered].sort((a, b) => Number(a.done) - Number(b.done) || b.createdAt.localeCompare(a.createdAt))
  const groups = groupByDay(sorted)

  const cravingNotes = sharedNotes.filter(n => n.kind === 'craving')
  const otherNotes = sharedNotes.filter(n => n.kind !== 'craving')

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.blobTopRight} pointerEvents="none" />
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        scrollEnabled={autoScroll.scrollEnabled}
        onLayout={autoScroll.onLayout}
        onContentSizeChange={autoScroll.onContentSizeChange}
        keyboardShouldPersistTaps="handled"
      >

        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <BabyMark size={34} />
            <Text style={styles.appName}>Bumpling</Text>
          </View>
          <View style={styles.headerRight}>
            <TouchableOpacity style={styles.profileBtn} onPress={() => router.push('/profile')} accessibilityLabel={t('profileLabel')}>
              <Ionicons name="person-outline" size={20} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>
        </View>

        {isPartnerView ? (
          <>
            <View style={styles.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{t('partnerTitle')}</Text>
                <Text style={styles.subtitle}>{t('partnerSub')}</Text>
              </View>
            </View>

            {(pushStatus === 'askable' || pushStatus === 'blocked') && (
              <TouchableOpacity style={styles.pushCard} onPress={handleEnablePush} activeOpacity={0.7} accessibilityRole="button">
                <View style={styles.pushIcon}>
                  <Ionicons name="notifications-outline" size={18} color={colors.primaryDark} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cravingText}>{t('pushTitle')}</Text>
                  <Text style={styles.cravingMeta}>{pushStatus === 'blocked' ? t('pushBlockedBody') : t('pushBody')}</Text>
                </View>
              </TouchableOpacity>
            )}

            {sharedNotes.length === 0 ? (
              <View style={styles.partnerTipCard}>
                <Ionicons name="heart-outline" size={18} color={colors.lavenderDeep} />
                <Text style={styles.partnerTipText}>{partnerTip}</Text>
              </View>
            ) : (
              <>
                {cravingNotes.length > 0 && (
                  <View style={styles.section}>
                    <Text style={styles.sectionLabel}>{t('cravingsTitle')}</Text>
                    <View style={{ gap: 8 }}>
                      {cravingNotes.map(note => (
                        <View key={note.id} style={styles.cravingCard}>
                          <View style={styles.cravingIcon}>
                            <Ionicons name="ice-cream-outline" size={18} color={colors.primaryDark} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.cravingText}>{note.text}</Text>
                            <Text style={styles.cravingMeta}>{formatEntryDay(note.createdAt)} · {formatEntryTime(note.createdAt)}</Text>
                          </View>
                        </View>
                      ))}
                    </View>
                  </View>
                )}

                {otherNotes.length > 0 && (
                  <View style={styles.section}>
                    <View style={styles.list}>
                      {otherNotes.map(note => (
                        <View key={note.id} style={styles.row}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.rowTitle}>{note.text}</Text>
                            <Text style={styles.rowDetail}>{formatEntryDay(note.createdAt)} · {formatEntryTime(note.createdAt)}</Text>
                          </View>
                        </View>
                      ))}
                    </View>
                  </View>
                )}
              </>
            )}
          </>
        ) : (
          <>
            <View style={styles.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{t('heroTitle')}</Text>
                <Text style={styles.subtitle}>{t('heroSub')}</Text>
              </View>
              <TouchableOpacity style={styles.menuBtn} onPress={handleMenu} accessibilityLabel={t('moreOptions')} hitSlop={8}>
                <Ionicons name="ellipsis-horizontal" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.composer}>
              <TextInput
                style={[styles.input, isRTL && styles.inputRTL]}
                value={text}
                onChangeText={setText}
                placeholder={t('placeholder')}
                placeholderTextColor={colors.textSecondary}
                multiline
              />
              <View style={styles.composerRow}>
                <View style={styles.typeToggle}>
                  {(['thought', 'doctor'] as EntryKind[]).map(k => {
                    const meta = KIND_META[k]
                    const active = kind === k
                    return (
                      <TouchableOpacity
                        key={k}
                        style={[styles.typeChip, active && styles.typeChipActive]}
                        onPress={() => setKind(k)}
                      >
                        <Ionicons name={meta.icon} size={13} color={active ? '#fff' : colors.textSecondary} />
                        <Text style={[styles.typeChipText, active && styles.typeChipTextActive]}>{meta.label}</Text>
                      </TouchableOpacity>
                    )
                  })}
                </View>
                <TouchableOpacity
                  style={[styles.addBtn, !text.trim() && styles.addBtnDisabled, mirrorStyles && styles.addBtnRTL]}
                  onPress={quickAdd}
                  disabled={!text.trim()}
                  accessibilityLabel={t('addEntry')}
                >
                  <Ionicons name="add" size={20} color="#fff" />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.cravingSection}>
              <View style={styles.cravingSectionHeader}>
                <View style={styles.cravingSectionIcon}>
                  <Ionicons name="ice-cream-outline" size={15} color={colors.primaryDark} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cravingSectionTitle}>{t('cravingSectionTitle')}</Text>
                  <Text style={styles.cravingSectionSubtitle}>{t('cravingSectionSubtitle')}</Text>
                </View>
              </View>

              <View style={styles.cravingComposerRow}>
                <TextInput
                  style={[styles.cravingInput, isRTL && styles.inputRTL]}
                  value={cravingText}
                  onChangeText={setCravingText}
                  placeholder={t('cravingPlaceholder')}
                  placeholderTextColor={colors.textSecondary}
                />
                <TouchableOpacity
                  style={[styles.addBtn, styles.addBtnCraving, !cravingText.trim() && styles.addBtnDisabled, mirrorStyles && styles.addBtnRTL]}
                  onPress={quickAddCraving}
                  disabled={!cravingText.trim()}
                  accessibilityLabel={t('addEntry')}
                >
                  <Ionicons name="add" size={20} color="#fff" />
                </TouchableOpacity>
              </View>

              {myCravings.length > 0 && (
                <View style={styles.cravingList}>
                  {myCravings.map(item => (
                    <TouchableOpacity
                      key={item.id}
                      style={styles.cravingCard}
                      onPress={() => router.push({ pathname: '/edit-brain-dump', params: { id: item.id } })}
                      activeOpacity={0.7}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cravingText} numberOfLines={1}>{item.text}</Text>
                        <Text style={styles.cravingMeta}>{formatEntryDay(item.createdAt)} · {formatEntryTime(item.createdAt)}</Text>
                      </View>
                      <TouchableOpacity onPress={() => confirmDelete(item.id)} hitSlop={8} accessibilityLabel={t('deleteEntry')}>
                        <Ionicons name="trash-outline" size={15} color={colors.urgent} />
                      </TouchableOpacity>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>

            <View style={styles.filterRow}>
              {FILTERS.map(f => (
                <TouchableOpacity key={f.key} onPress={() => setFilter(f.key)} hitSlop={6}>
                  <Text style={[styles.filterText, filter === f.key && styles.filterTextActive]}>
                    {f.label} ({counts[f.key]})
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {groups.length === 0 ? (
              <Text style={styles.emptyText}>
                {nonCravingEntries.length === 0 ? t('emptyNoEntries') : t('emptyNoMatch')}
              </Text>
            ) : (
              groups.map(group => (
                <View key={group.label} style={styles.section}>
                  <Text style={styles.sectionLabel}>{group.label}</Text>
                  <View style={styles.list}>
                    {group.items.map(item => (
                      <Row
                        key={item.id}
                        item={item}
                        meta={KIND_META[item.kind]}
                        onPress={() => router.push({ pathname: '/edit-brain-dump', params: { id: item.id } })}
                        onToggleDone={() => handleToggleDone(item.id)}
                        onToggleShared={() => handleToggleShared(item.id)}
                        onDelete={() => confirmDelete(item.id)}
                      />
                    ))}
                  </View>
                </View>
              ))
            )}
          </>
        )}

      </ScrollView>
    </SafeAreaView>
  )
}

function Row({ item, meta, onPress, onToggleDone, onToggleShared, onDelete }: {
  item: Entry
  meta: { icon: IoniconsName; color: string; label: string }
  onPress: () => void
  onToggleDone: () => void
  onToggleShared: () => void
  onDelete: () => void
}) {
  const { t } = useTranslation('brainDump')
  return (
    <View style={styles.row}>
      <TouchableOpacity
        style={[styles.checkbox, item.done && styles.checkboxChecked]}
        onPress={onToggleDone}
        hitSlop={6}
        accessibilityLabel={item.done ? t('markNotDone') : t('markDone')}
      >
        {item.done && <Ionicons name="checkmark" size={12} color="#fff" />}
      </TouchableOpacity>

      <Ionicons name={meta.icon} size={15} color={item.done ? colors.textSecondary : meta.color} />

      <TouchableOpacity style={styles.rowBody} onPress={onPress} activeOpacity={0.6}>
        <Text style={[styles.rowTitle, item.done && styles.rowTitleDone]} numberOfLines={1}>{item.text}</Text>
        {!!item.details && (
          <Text style={styles.rowDetail} numberOfLines={1}>{item.details}</Text>
        )}
      </TouchableOpacity>

      <View style={styles.rowTrailing}>
        <Text style={styles.rowMeta}>{formatEntryTime(item.createdAt)}</Text>
        <View style={styles.rowActions}>
          <TouchableOpacity
            onPress={onToggleShared}
            hitSlop={8}
            accessibilityLabel={item.sharedWithPartner ? t('unshareEntry') : t('shareEntry')}
          >
            <Ionicons
              name={item.sharedWithPartner ? 'people' : 'people-outline'}
              size={15}
              color={item.sharedWithPartner ? colors.sageDeep : colors.textSecondary}
            />
          </TouchableOpacity>
          <TouchableOpacity onPress={onDelete} hitSlop={8} accessibilityLabel={t('deleteEntry')}>
            <Ionicons name="trash-outline" size={15} color={colors.urgent} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: colors.background, position: 'relative', overflow: 'hidden' },

  // Same soft-corner-wash technique as the desktop web preview frame, scaled
  // down for the screen itself — one touch of color on an otherwise flat
  // page. Top-right only: a matching bottom-left blob sits right where the
  // floating tab bar's own rounded shapes are, on a different layer outside
  // this screen's container — at any screen height short enough to show it
  // at all, it reads as a rendering glitch poking out from behind the tab
  // bar rather than a deliberate corner wash, so it's not worth the risk.
  blobTopRight: { position: 'absolute', top: -170, right: -150, width: 360, height: 360, borderRadius: 180, backgroundColor: colors.peach, opacity: 0.4 },
  scroll: { paddingHorizontal: spacing.md, paddingTop: 28, paddingBottom: 56 },

  header:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  appName:    { fontSize: 24, fontWeight: '700', color: colors.textPrimary },
  profileBtn: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },

  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, marginBottom: spacing.md },
  title:    { fontFamily: fonts.headline, fontSize: 21, color: colors.textPrimary },
  subtitle: { fontSize: 13, color: colors.textSecondary, marginTop: 3, lineHeight: 18 },
  menuBtn:  { padding: 4, marginTop: 2 },

  composer: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border, paddingVertical: spacing.sm, marginBottom: spacing.md },
  input:    { fontSize: 15, color: colors.textPrimary, minHeight: 40, textAlignVertical: 'top', marginBottom: spacing.sm, textAlign: 'left' },
  inputRTL: { textAlign: 'right' },
  composerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },

  typeToggle:      { flexDirection: 'row', flexWrap: 'wrap', gap: 8, flex: 1 },
  typeChip:        { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 7, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border },
  typeChipActive:  { backgroundColor: colors.primary, borderColor: colors.primary },
  typeChipText:    { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  typeChipTextActive: { color: '#fff' },

  addBtn:         { width: 36, height: 36, borderRadius: radius.pill, backgroundColor: colors.textPrimary, alignItems: 'center', justifyContent: 'center', marginLeft: spacing.xs },
  addBtnCraving:  { backgroundColor: colors.primary },
  addBtnRTL:      { marginLeft: 0, marginRight: spacing.xs },
  addBtnDisabled: { opacity: 0.35 },

  cravingSection:       { backgroundColor: colors.peach, borderRadius: radius.xl, padding: spacing.sm, marginBottom: spacing.md, gap: spacing.sm },
  cravingSectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cravingSectionIcon:   { width: 24, height: 24, borderRadius: 12, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  cravingSectionTitle:    { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  cravingSectionSubtitle: { fontSize: 11.5, color: colors.textSecondary, marginTop: 1, lineHeight: 15 },

  cravingComposerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  cravingInput: { flex: 1, backgroundColor: '#fff', borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14.5, color: colors.textPrimary, textAlign: 'left' },

  cravingList: { gap: 8 },

  filterRow: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.md },
  filterText:       { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  filterTextActive: { color: colors.textPrimary },

  emptyText: { fontSize: 13.5, color: colors.textSecondary, lineHeight: 19, marginTop: spacing.sm },

  partnerTipCard: { flexDirection: 'row', gap: 10, backgroundColor: colors.lavender, borderRadius: radius.xl, padding: spacing.sm, alignItems: 'flex-start' },
  partnerTipText: { flex: 1, fontSize: 13.5, color: colors.textPrimary, opacity: 0.8, lineHeight: 19 },

  pushCard: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.peach, borderRadius: radius.xl, padding: spacing.sm, marginBottom: spacing.md },
  pushIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },

  cravingCard: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: radius.xl, padding: spacing.sm },
  cravingIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.peach, alignItems: 'center', justifyContent: 'center' },
  cravingText: { fontSize: 14.5, fontWeight: '700', color: colors.textPrimary },
  cravingMeta: { fontSize: 11.5, color: colors.textSecondary, marginTop: 2 },

  section:      { marginBottom: spacing.md },
  sectionLabel: { fontSize: 11.5, fontWeight: '600', color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 2 },
  list:         { borderTopWidth: 1, borderTopColor: colors.border },

  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  checkbox:        { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  checkboxChecked: { backgroundColor: colors.sageDeep, borderColor: colors.sageDeep },

  rowBody:  { flex: 1 },
  rowTitle: { fontSize: 14.5, fontWeight: '600', color: colors.textPrimary },
  rowTitleDone: { color: colors.textSecondary, textDecorationLine: 'line-through' },
  rowDetail: { fontSize: 12.5, color: colors.textSecondary, marginTop: 2 },

  rowTrailing: { alignItems: 'flex-end', gap: 8 },
  rowMeta:     { fontSize: 11, color: colors.textSecondary },
  rowActions:  { flexDirection: 'row', alignItems: 'center', gap: 10 },
})

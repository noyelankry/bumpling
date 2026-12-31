import { useCallback, useRef, useState } from 'react'
import { View, StyleSheet, TouchableOpacity, ScrollView, Modal } from 'react-native'
import { Image } from 'expo-image'
import { Text } from '../../components/Text'
import { TextInput } from '../../components/TextInput'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter, useFocusEffect } from 'expo-router'
import { useScrollToTop } from '@react-navigation/native'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { colors, spacing, radius, fonts } from '../../lib/theme'
import { HeaderMark } from '../../components/HeaderMark'
import { LoopLine } from '../../components/illustrations'
import { PenIcon, type PenIconName } from '../../components/PenIcon'
import { SearchBar } from '../../components/SearchBar'
import { useLanguage } from '../../lib/i18n/LanguageProvider'
import { useDirectionalIcon } from '../../lib/i18n/useDirectionalIcon'
import { useToday } from '../../lib/today'
import {
  type Entry, type EntryKind, type Filter,
  lastSeenEntries, loadEntries, addEntry, toggleDone, toggleSharedWithPartner, removeEntry, deleteAllEntries, filterGroupOf, matchesSearch, SUGGESTED_TAGS,
} from '../../lib/brainDump'
import { formatAdded } from '../../lib/cravings'
import { type PhotoSource } from '../../lib/bumpPhotos'
import { loadNotePhotos, notePhotosSupported, setNotePhoto, syncNotePhotos } from '../../lib/notePhotos'
import { useNotePhotoPicker } from '../../lib/useNotePhotoPicker'
import { currentRole, lastSeenRole } from '../../lib/carePlan'
import { lastSeenSharedNotes, loadSharedNotes, type SharedNote } from '../../lib/partnerView'
import { subscribeToTable } from '../../lib/supabase'
import { tryChange } from '../../lib/saving'
import { showAlert, confirmAction } from '../../lib/alert'
import { LoadFailed } from '../../components/LoadFailed'

type IoniconsName = React.ComponentProps<typeof Ionicons>['name']
type NoteKind = Exclude<EntryKind, 'craving'>
type Action = { icon: IoniconsName; label: string; onPress: () => void; color?: string }

const RECENT_COUNT = 3

const KINDS: { kind: NoteKind; icon: PenIconName; label: 'filterDoctor' | 'filterPersonal' }[] = [
  { kind: 'doctor', icon: 'stethoscope', label: 'filterDoctor' },
  { kind: 'thought', icon: 'heart', label: 'filterPersonal' },
]

const FILTERS: { key: Filter; label: 'filterAll' | 'filterDoctor' | 'filterPersonal' }[] = [
  { key: 'all', label: 'filterAll' },
  { key: 'doctor', label: 'filterDoctor' },
  { key: 'personal', label: 'filterPersonal' },
]

function noteIcon(note: { kind: EntryKind; text: string }): PenIconName {
  if (note.kind === 'doctor') return 'stethoscope'
  return note.text.trim().endsWith('?') ? 'bulb' : 'heart'
}

export default function BrainDumpScreen() {
  const list = useRef<ScrollView>(null)
  useScrollToTop(list)
  useToday()
  const router = useRouter()
  const { t } = useTranslation('brainDump')
  const { isRTL, mirrorStyles } = useLanguage()
  const { forward } = useDirectionalIcon()
  // A new one each day rather than every render — "tip of the day" should
  // feel stable if she checks back a few times, not reshuffle on every tap.
  const partnerTips = t('partnerTips', { returnObjects: true }) as string[]
  const partnerTip = partnerTips[Math.floor(Date.now() / 86400000) % partnerTips.length]
  const [entries, setEntries] = useState<Entry[]>(() => lastSeenEntries() ?? [])
  const [loaded, setLoaded] = useState(() => lastSeenEntries() !== null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [photos, setPhotos] = useState<Record<string, string>>({})
  const [text, setText] = useState('')
  const [kind, setKind] = useState<NoteKind>('thought')
  const [photo, setPhoto] = useState<PhotoSource | null>(null)
  const [saving, setSaving] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const [filter, setFilter] = useState<Filter>('all')
  const [search, setSearch] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [openPhoto, setOpenPhoto] = useState<SharedNote['photo']>()
  const [openId, setOpenId] = useState<string | null>(null)
  const [isPartnerView, setIsPartnerView] = useState<boolean | null>(() => lastSeenRole() && lastSeenRole() === 'partner')
  const [sharedNotes, setSharedNotes] = useState<SharedNote[]>(lastSeenSharedNotes)
  const choosePhoto = useNotePhotoPicker(setPhoto)

  useFocusEffect(useCallback(() => {
    let active = true
    let unsubscribe: (() => void) | undefined
    currentRole().then(role => {
      if (!active) return
      const partner = role === 'partner'
      setIsPartnerView(partner)
      if (partner) {
        const load = () => { loadSharedNotes().then(notes => { setSharedNotes(notes); setLoaded(true); setFailed(false) }, () => setFailed(true)) }
        load()
        // Mom may share/unshare a note while her partner is sitting on this
        // screen — push the change instead of waiting for the next focus.
        unsubscribe = subscribeToTable('brain_dump_entries', load, { pollMs: 60_000 })
      } else {
        loadEntries().then(all => { if (active) { setEntries(all); setLoaded(true); setFailed(false) } }, () => setFailed(true))
        const showPhotos = () => loadNotePhotos().then(all => { if (active) setPhotos(all) })
        showPhotos()
        syncNotePhotos().then(showPhotos, () => {})
      }
    })
    return () => {
      active = false
      unsubscribe?.()
    }
  }, [attempt]))

  function closeSearch() {
    setSearchOpen(false)
    setSearch('')
  }

  const canAdd = !!(text.trim() || photo) && !saving

  async function add() {
    if (!canAdd) return
    setSaving(true)
    const next = await addEntry(entries, { text: text.trim() || t('photoOnly'), kind })
    if (next === entries) {
      setSaving(false)
      return showAlert(t('addError'))
    }
    if (photo) {
      try {
        await setNotePhoto(next[0].id, photo)
        setPhotos(await loadNotePhotos())
      } catch {
        showAlert(t('photoSaveError'))
      }
    }
    setEntries(next)
    closeSearch()
    setText('')
    setPhoto(null)
    setSaving(false)
  }

  async function change(next: Promise<Entry[]>) {
    const changed = await tryChange(next)
    if (changed) setEntries(changed)
  }

  function confirmDelete(id: string) {
    const doDelete = () => change(removeEntry(entries, id))
    confirmAction({ title: t('deleteEntryTitle'), yes: t('delete'), no: t('cancel') }, doDelete)
  }

  function confirmClear() {
    const doClear = async () => {
      if (await deleteAllEntries()) setEntries(all => all.filter(e => e.kind === 'craving'))
      else showAlert(t('clearAllError'))
    }
    confirmAction({ title: t('clearAllConfirm'), message: t('clearAllWarning'), yes: t('delete'), no: t('cancel') }, doClear)
  }

  const edit = (id: string) => {
    setOpenId(null)
    router.push({ pathname: '/edit-brain-dump', params: { id } })
  }

  const actionsFor = (item: Entry): Action[] => [
    {
      icon: item.done ? 'refresh' : 'checkmark',
      label: t(item.done ? 'notDone' : 'done'),
      onPress: () => { setOpenId(null); change(toggleDone(entries, item.id)) },
    },
    { icon: 'create-outline', label: t('edit'), onPress: () => edit(item.id) },
    {
      icon: item.sharedWithPartner ? 'people' : 'people-outline',
      label: t(item.sharedWithPartner ? 'unshareEntry' : 'shareEntry'),
      onPress: () => { setOpenId(null); change(toggleSharedWithPartner(entries, item.id)) },
    },
    { icon: 'trash-outline', label: t('delete'), onPress: () => confirmDelete(item.id), color: colors.urgent },
  ]

  // Cravings have their own tab.
  const notes = entries
    .filter(e => e.kind !== 'craving')
    .sort((a, b) => Number(a.done) - Number(b.done) || b.createdAt.localeCompare(a.createdAt))
  const query = showAll ? search.trim() : ''
  const tagLabels = (entry: Entry) => SUGGESTED_TAGS.filter(tag => entry.tags.includes(tag)).map(tag => t(`tag.${tag}` as 'tag.sleep'))
  const found = query ? notes.filter(e => matchesSearch(e, query, tagLabels(e))) : notes
  const inFilter = (key: Filter) => found.filter(e => key === 'all' || filterGroupOf(e.kind) === key)
  const shown = showAll ? inFilter(filter) : notes.slice(0, RECENT_COUNT)
  const partnerNotes = sharedNotes.filter(n => n.kind !== 'craving')

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={[styles.blob, mirrorStyles && styles.blobRTL]} pointerEvents="none" />
      <ScrollView
        ref={list}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        alwaysBounceVertical={false}
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <HeaderMark />
            <Text style={styles.appName}>Tiny Fist Bump</Text>
          </View>
          <TouchableOpacity style={styles.profileBtn} onPress={() => router.push('/profile')} accessibilityRole="button" accessibilityLabel={t('profileLabel')}>
            <Ionicons name="person-outline" size={20} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        {isPartnerView !== null && (
          <View style={styles.titleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{t(isPartnerView ? 'partnerTitle' : 'heroTitle')}</Text>
              <Text style={styles.subtitle}>{t(isPartnerView ? 'partnerSub' : 'heroSub')}</Text>
            </View>
            <View style={[styles.loop, mirrorStyles && styles.loopRTL]}><LoopLine width={122} /></View>
          </View>
        )}

        {isPartnerView === true && failed && !loaded && <LoadFailed title={t('loadFailed')} onRetry={() => { setFailed(false); setAttempt(n => n + 1) }} />}

        {isPartnerView === true && (partnerNotes.length === 0 ? loaded && (
          <View style={styles.softCard}>
            <PenIcon name="heart" size={26} color={colors.accentText} />
            <Text style={styles.softCardText}>{partnerTip}</Text>
          </View>
        ) : (
          <View style={styles.list}>
            {partnerNotes.map(note => (
              <NoteCard key={note.id} note={note} photo={note.photo} onPress={note.photo && (() => setOpenPhoto(note.photo))} />
            ))}
          </View>
        ))}

        {isPartnerView === false && (
          <>
            <View style={styles.composer}>
              <View style={styles.composerRow}>
                <PenIcon name="sparkles" size={30} color={colors.primaryDark} />
                <TextInput
                  style={[styles.input, isRTL && styles.inputRTL]}
                  value={text}
                  onChangeText={setText}
                  placeholder={t('placeholder')}
                  placeholderTextColor={colors.textSecondary}
                  multiline
                />
                <TouchableOpacity
                  style={[styles.sendBtn, !canAdd && styles.sendBtnDisabled]}
                  onPress={add}
                  disabled={!canAdd}
                  accessibilityRole="button"
                  accessibilityLabel={t('addEntry')}
                >
                  <Ionicons name="arrow-up" size={20} color="#fff" />
                </TouchableOpacity>
              </View>
              {photo && (
                <View style={styles.attached}>
                  <Image source={photo.uri} style={styles.attachedPhoto} contentFit="cover" accessibilityLabel={t('photoAttached')} />
                  <TouchableOpacity style={[styles.attachedRemove, mirrorStyles && styles.attachedRemoveRTL]} onPress={() => setPhoto(null)} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('removePhoto')}>
                    <Ionicons name="close" size={16} color={colors.textPrimary} />
                  </TouchableOpacity>
                </View>
              )}
              <View style={styles.divider} />
              <View style={styles.chips}>
                {KINDS.map(k => (
                  <TouchableOpacity
                    key={k.kind}
                    style={[styles.chip, kind === k.kind && styles.chipActive]}
                    onPress={() => setKind(k.kind)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: kind === k.kind }}
                  >
                    <PenIcon name={k.icon} size={17} />
                    <Text style={styles.chipText}>{t(k.label)}</Text>
                  </TouchableOpacity>
                ))}
                {notePhotosSupported && (
                  <>
                    <View style={styles.chipDivider} />
                    <TouchableOpacity style={styles.chip} onPress={choosePhoto} accessibilityRole="button">
                      <PenIcon name="camera" size={17} />
                      <Text style={styles.chipText}>{t('addPhoto')}</Text>
                    </TouchableOpacity>
                  </>
                )}
              </View>
            </View>

            {notes.length === 0 ? (
              loaded ? <Text style={styles.emptyText}>{t('emptyNoEntries')}</Text>
                : failed && <LoadFailed title={t('loadFailed')} onRetry={() => { setFailed(false); setAttempt(n => n + 1) }} />
            ) : (
              <>
                <View style={styles.listHeader}>
                  <Text style={styles.listTitle}>{t(showAll ? 'all' : 'recent')}</Text>
                  {notes.length > RECENT_COUNT && (
                    <TouchableOpacity
                      style={styles.searchBtn}
                      onPress={() => { setShowAll(true); setSearchOpen(true); setOpenId(null) }}
                      accessibilityRole="button"
                      accessibilityLabel={t('search')}
                    >
                      <Ionicons name="search" size={19} color={colors.textMuted} />
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    style={styles.seeAll}
                    onPress={() => { setShowAll(!showAll); setFilter('all'); setOpenId(null) }}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: showAll }}
                  >
                    <Text style={styles.seeAllText}>{t(showAll ? 'showLess' : 'seeAll')}</Text>
                    <Ionicons name={showAll ? 'chevron-up' : forward} size={16} color={colors.textMuted} />
                  </TouchableOpacity>
                  {searchOpen && <SearchBar value={search} onChange={setSearch} onClose={closeSearch} />}
                </View>

                {showAll && (
                  <View style={styles.filters}>
                    {FILTERS.map(f => (
                      <TouchableOpacity
                        key={f.key}
                        style={[styles.chip, filter === f.key && styles.chipActive]}
                        onPress={() => setFilter(f.key)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: filter === f.key }}
                      >
                        <Text style={styles.chipText}>{t(f.label)} ({inFilter(f.key).length})</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {shown.length === 0 && <Text style={styles.emptyText}>{query ? t('emptyNoResults', { search: query }) : t('emptyNoMatch')}</Text>}
                <View style={styles.list}>
                  {shown.map(item => (
                    <NoteCard
                      key={item.id}
                      note={item}
                      photo={photos[item.id]}
                      actions={openId === item.id ? actionsFor(item) : undefined}
                      onPress={() => edit(item.id)}
                      onToggle={() => setOpenId(id => id === item.id ? null : item.id)}
                    />
                  ))}
                </View>
              </>
            )}

            <View style={styles.softCard}>
              <PenIcon name="sprig" size={38} color={colors.primaryDark} />
              <View style={{ flex: 1 }}>
                <Text style={styles.softCardTitle}>{t('calmTitle')}</Text>
                <Text style={styles.meta}>{t('calmBody')}</Text>
              </View>
            </View>

            {showAll && !query && notes.length > 0 && (
              <TouchableOpacity style={styles.clearAll} onPress={confirmClear} accessibilityRole="button">
                <Text style={styles.clearAllText}>{t('clearAll')}</Text>
              </TouchableOpacity>
            )}
          </>
        )}
      </ScrollView>
      <Modal visible={!!openPhoto} transparent animationType="fade" onRequestClose={() => setOpenPhoto(undefined)}>
        <TouchableOpacity style={styles.photoPage} activeOpacity={1} onPress={() => setOpenPhoto(undefined)} accessibilityRole="button" accessibilityLabel={t('closePhoto')}>
          <Image source={openPhoto} style={styles.photoFull} contentFit="contain" cachePolicy="memory" />
          <View style={[styles.photoClose, mirrorStyles && styles.photoCloseRTL]}><Ionicons name="close" size={24} color="#fff" /></View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  )
}

function NoteCard({ note, photo, actions, onPress, onToggle }: {
  note: SharedNote | Entry
  photo?: string | SharedNote['photo']
  actions?: Action[]
  onPress?: () => void
  onToggle?: () => void
}) {
  const { t } = useTranslation('brainDump')
  const own = 'done' in note ? note : null
  const meta = [
    formatAdded(note.createdAt),
    t(note.kind === 'doctor' ? 'filterDoctor' : 'filterPersonal'),
    ...(own?.sharedWithPartner ? [t('shared')] : []),
  ].join(' • ')
  return (
    <View style={styles.card}>
      <View style={styles.cardRow}>
        <TouchableOpacity style={styles.cardMain} onPress={onPress} disabled={!onPress} activeOpacity={0.6} accessibilityRole={onPress && 'button'}>
          {photo ? (
            <Image source={photo} style={styles.thumb} contentFit="cover" cachePolicy={own ? 'disk' : 'memory'} accessibilityLabel={t('notePhoto')} />
          ) : (
            <View style={styles.thumb}><PenIcon name={own?.done ? 'check' : noteIcon(note)} size={26} color={own?.done ? colors.textMuted : colors.textPrimary} /></View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={[styles.cardTitle, own?.done && styles.cardTitleDone]} numberOfLines={own ? 2 : undefined}>{note.text}</Text>
            {!!own?.details && <Text style={styles.meta} numberOfLines={1}>{own.details}</Text>}
            <Text style={styles.meta}>{meta}</Text>
          </View>
        </TouchableOpacity>
        {onToggle && (
          <TouchableOpacity
            style={styles.moreBtn}
            onPress={onToggle}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={t('options', { note: note.text })}
            accessibilityState={{ expanded: !!actions }}
          >
            <Ionicons name="ellipsis-horizontal" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>
      {actions && (
        <View style={styles.actions}>
          {actions.map(action => (
            <TouchableOpacity key={action.label} style={styles.action} onPress={action.onPress} accessibilityRole="button">
              <Ionicons name={action.icon} size={15} color={action.color ?? colors.textPrimary} />
              <Text style={[styles.actionText, action.color && { color: action.color }]}>{action.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  safe:    { flex: 1, backgroundColor: colors.background, position: 'relative', overflow: 'hidden' },
  blob:    { position: 'absolute', top: -170, right: -150, width: 400, height: 400, borderRadius: 200, backgroundColor: colors.peach, opacity: 0.4 },
  blobRTL: { right: 'auto', left: -150 },
  scroll:  { paddingHorizontal: 20, paddingTop: 28, paddingBottom: 40 },

  header:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md, paddingHorizontal: 8 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  appName:    { fontSize: 24, fontWeight: '700', color: colors.textPrimary },
  profileBtn: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },

  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 18, marginBottom: 24, paddingStart: 8 },
  title:    { fontFamily: fonts.headline, fontSize: 24, lineHeight: 31, color: colors.textPrimary },
  subtitle: { fontSize: 14, color: colors.textMuted, marginTop: 6, lineHeight: 20 },
  loop:     { marginRight: -20, marginTop: 6 },
  loopRTL:  { marginRight: 0, marginLeft: -20 },

  composer:    { backgroundColor: colors.card, borderRadius: radius.xl, padding: 12, marginBottom: 28, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 12, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  composerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  input:       { flex: 1, minHeight: 44, maxHeight: 160, paddingTop: 12, paddingBottom: 10, fontSize: 16, color: colors.textPrimary, textAlign: 'left' },
  inputRTL:    { textAlign: 'right' },
  sendBtn:     { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  sendBtnDisabled: { opacity: 0.45 },

  attached:       { alignSelf: 'flex-start', marginTop: 8 },
  attachedPhoto:  { width: 84, height: 84, borderRadius: radius.md },
  attachedRemove: { position: 'absolute', top: -8, right: -8, width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  attachedRemoveRTL: { right: 'auto', left: -8 },

  divider:     { height: 1, backgroundColor: colors.border, marginVertical: 10 },
  chips:       { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  chip:        { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 38, paddingHorizontal: 9, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background },
  chipActive:  { backgroundColor: colors.peach, borderColor: colors.peachDeep },
  chipText:    { fontSize: 12.5, fontWeight: '500', color: colors.textPrimary },
  chipDivider: { width: 1, height: 22, backgroundColor: colors.border },

  listHeader: { flexDirection: 'row', alignItems: 'center', minHeight: 44, marginTop: -7, marginBottom: 8 },
  searchBtn:  { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  listTitle:  { flex: 1, paddingStart: 4, fontSize: 17, fontWeight: '600', color: colors.textPrimary },
  seeAll:     { flexDirection: 'row', alignItems: 'center', gap: 4, paddingEnd: 4 },
  seeAllText: { fontSize: 14, color: colors.textMuted },
  filters:    { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: spacing.sm },
  emptyText:  { fontSize: 14, color: colors.textMuted, lineHeight: 20, paddingHorizontal: 4, marginBottom: 24 },
  list:       { gap: 10, marginBottom: 20 },

  card:      { backgroundColor: colors.card, borderRadius: radius.xl, padding: spacing.sm, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  cardRow:   { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardMain:  { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  thumb:     { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.peach, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 16, fontWeight: '500', color: colors.textPrimary },
  cardTitleDone: { color: colors.textMuted, textDecorationLine: 'line-through' },
  meta:      { fontSize: 12.5, color: colors.textMuted, marginTop: 2 },
  moreBtn:   { paddingHorizontal: 6, paddingVertical: 8 },

  actions:    { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: spacing.sm },
  action:     { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 14, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  actionText: { fontSize: 13, fontWeight: '600', color: colors.textPrimary },

  photoPage:  { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)' },
  photoFull:  { flex: 1 },
  photoClose: { position: 'absolute', top: 60, right: 20, width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.2)' },
  photoCloseRTL: { right: 'auto', left: 20 },

  softCard:      { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.peach, borderRadius: radius.xl, paddingHorizontal: 18, paddingVertical: 14 },
  softCardTitle: { fontSize: 14.5, fontWeight: '600', color: colors.textPrimary },
  softCardText:  { flex: 1, fontSize: 14, lineHeight: 20, color: colors.textPrimary },

  clearAll:     { alignSelf: 'center', minHeight: 44, justifyContent: 'center', marginTop: spacing.sm },
  clearAllText: { fontSize: 13.5, color: colors.urgent },
})

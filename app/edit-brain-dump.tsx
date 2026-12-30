import { useCallback, useMemo, useState } from 'react'
import { View, StyleSheet, TouchableOpacity, ScrollView, KeyboardAvoidingView, Platform, Alert, ActivityIndicator } from 'react-native'
import { Image } from 'expo-image'
import { Text } from '../components/Text'
import { TextInput } from '../components/TextInput'
import { PenIcon, type PenIconName } from '../components/PenIcon'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { colors, spacing, radius, fonts } from '../lib/theme'
import { goBack } from '../lib/navigation'
import { formatDate } from '../lib/pregnancy'
import { useToday } from '../lib/today'
import { DEFAULT_CARE_ITEMS, loadCareItems, loadLMP, computeCareItems, getItemTitle, type CareItemWithCustom } from '../lib/carePlan'
import { type Entry, type EntryKind, loadEntries, updateEntry, removeEntry, SUGGESTED_TAGS } from '../lib/brainDump'
import { tryChange } from '../lib/saving'
import { showAlert } from '../lib/alert'
import { partnerAccess } from '../lib/partnerInvite'
import { type PhotoSource } from '../lib/bumpPhotos'
import { loadNotePhotos, notePhotosSupported, setNotePhoto } from '../lib/notePhotos'
import { useNotePhotoPicker } from '../lib/useNotePhotoPicker'
import { useDirectionalIcon } from '../lib/i18n/useDirectionalIcon'
import { useLanguage } from '../lib/i18n/LanguageProvider'

type IoniconsName = React.ComponentProps<typeof Ionicons>['name']
type Section = 'details' | 'appointment' | 'tags' | null

export default function EditBrainDumpScreen() {
  const today = useToday()
  const router = useRouter()
  const { t } = useTranslation('editBrainDump')
  const { t: tTag } = useTranslation('brainDump')
  const { t: tCommon } = useTranslation('common')
  const { back: backIcon, forward } = useDirectionalIcon()
  const { isRTL } = useLanguage()
  const KIND_OPTIONS: { kind: EntryKind; icon: PenIconName; label: string }[] = [
    { kind: 'thought', icon: 'heart', label: t('kindThought') },
    { kind: 'doctor', icon: 'stethoscope', label: t('kindDoctor') },
  ]
  const tagLabel = (tag: string): string =>
    SUGGESTED_TAGS.includes(tag.toLowerCase()) ? tTag(`tag.${tag.toLowerCase()}` as 'tag.sleep') : tag
  const { id } = useLocalSearchParams<{ id: string }>()

  const [entries, setEntries] = useState<Entry[]>([])
  const [loaded, setLoaded] = useState(false)
  const [text, setText] = useState('')
  const [kind, setKind] = useState<EntryKind>('thought')
  const isCraving = kind === 'craving'
  const back = () => goBack(router, isCraving ? '/(tabs)/cravings' : '/(tabs)/brain-dump')
  const [details, setDetails] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [appointmentId, setAppointmentId] = useState<string | undefined>()
  const [appointmentTitle, setAppointmentTitle] = useState<string | undefined>()
  const [sharedWithPartner, setSharedWithPartner] = useState(false)
  const [waiting, setWaiting] = useState(false)
  const [openSection, setOpenSection] = useState<Section>(null)
  const [saving, setSaving] = useState(false)
  const [savedPhoto, setSavedPhoto] = useState<string | undefined>()
  // Undefined until she changes the photo; null once she removes it.
  const [newPhoto, setNewPhoto] = useState<PhotoSource | null | undefined>()
  const choosePhoto = useNotePhotoPicker(setNewPhoto)
  const photoUri = newPhoto === undefined ? savedPhoto : newPhoto?.uri

  const [careItems, setCareItems] = useState<CareItemWithCustom[]>(DEFAULT_CARE_ITEMS)
  const [lmp, setLmp] = useState<Date>(today)

  useFocusEffect(useCallback(() => {
    loadCareItems().then(setCareItems)
    loadLMP().then(setLmp)
    partnerAccess().then(access => setWaiting(access === 'waiting'), () => {})
    loadNotePhotos().then(all => setSavedPhoto(id ? all[id] : undefined))
    loadEntries().then(all => {
      setEntries(all)
      const entry = all.find(e => e.id === id)
      if (entry) {
        setText(entry.text)
        setKind(entry.kind)
        setDetails(entry.details ?? '')
        setTags(entry.tags)
        setAppointmentId(entry.linkedAppointmentId)
        setAppointmentTitle(entry.linkedAppointmentTitle)
        setSharedWithPartner(entry.sharedWithPartner)
      }
      setLoaded(true)
    })
  }, [id]))

  const upcomingAppointments = useMemo(() => {
    return computeCareItems(careItems, lmp, today)
      .filter(i => !['done', 'skipped', 'past'].includes(i.status))
      .sort((a, b) => (a.scheduledAt ?? a.bookBy).getTime() - (b.scheduledAt ?? b.bookBy).getTime())
      .slice(0, 6)
  }, [careItems, lmp, today])

  function toggleSection(section: Exclude<Section, null>) {
    setOpenSection(s => s === section ? null : section)
  }

  function toggleTag(tag: string) {
    setTags(t => t.includes(tag) ? t.filter(x => x !== tag) : [...t, tag])
  }

  function pickAppointment(appId: string, title: string) {
    if (appointmentId === appId) {
      setAppointmentId(undefined)
      setAppointmentTitle(undefined)
    } else {
      setAppointmentId(appId)
      setAppointmentTitle(title)
    }
  }

  async function save() {
    const trimmed = text.trim()
    if (!trimmed || saving || !id) return
    setSaving(true)
    const saved = await tryChange(updateEntry(entries, id, {
      text: trimmed,
      kind,
      details,
      tags,
      linkedAppointmentId: appointmentId,
      linkedAppointmentTitle: appointmentTitle,
      sharedWithPartner,
    }))
    if (!saved) return setSaving(false)
    try {
      if (newPhoto !== undefined) await setNotePhoto(id, newPhoto)
    } catch {
      showAlert(tTag('photoSaveError'))
    }
    setSaving(false)
    back()
  }

  function confirmDelete() {
    if (!id) return
    const deleteTitle = t(isCraving ? 'deleteCravingTitle' : 'deleteEntryTitle')
    const doDelete = async () => { if (await tryChange(removeEntry(entries, id))) back() }
    if (Platform.OS === 'web') {
      if (window.confirm(deleteTitle)) doDelete()
      return
    }
    Alert.alert(deleteTitle, '', [
      { text: t('cancel'), style: 'cancel' },
      { text: t('delete'), style: 'destructive', onPress: doDelete },
    ])
  }

  if (!loaded) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={back} hitSlop={8} accessibilityLabel={tCommon('back')}>
            <Ionicons name={backIcon} size={22} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>
        <View style={styles.notFound}>
          <ActivityIndicator color={colors.primary} />
        </View>
      </SafeAreaView>
    )
  }

  if (!entries.some(e => e.id === id)) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={back} hitSlop={8} accessibilityLabel={tCommon('back')}>
            <Ionicons name={backIcon} size={22} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>
        <View style={styles.notFound}>
          <Text style={styles.notFoundText}>{t('notFound')}</Text>
        </View>
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>

        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={back} hitSlop={8} accessibilityLabel={tCommon('back')}>
            <Ionicons name={backIcon} size={22} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>
        <View style={styles.titleBlock}>
          <Text style={styles.pageTitle}>{t(isCraving ? 'editCraving' : 'editEntry')}</Text>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

          <View style={styles.inputRow}>
            <TextInput
              style={[styles.input, isRTL && styles.inputRTL]}
              value={text}
              onChangeText={setText}
              placeholder={t(isCraving ? 'cravingPlaceholder' : 'placeholder')}
              placeholderTextColor={colors.textSecondary}
              multiline
            />
          </View>
          {!isCraving && <View style={styles.typeToggle}>
            {KIND_OPTIONS.map(opt => {
              const active = kind === opt.kind
              return (
                <TouchableOpacity
                  key={opt.kind}
                  style={[styles.typeChip, active && styles.typeChipActive]}
                  onPress={() => setKind(opt.kind)}
                >
                  <PenIcon name={opt.icon} size={18} />
                  <Text style={styles.typeChipText}>{opt.label}</Text>
                </TouchableOpacity>
              )
            })}
          </View>}

          {photoUri && (
            <>
              <Image source={photoUri} style={styles.photo} contentFit="contain" accessibilityLabel={tTag('notePhoto')} />
              <TouchableOpacity style={styles.photoRemove} onPress={() => setNewPhoto(null)} accessibilityRole="button">
                <Ionicons name="close" size={15} color={colors.textMuted} />
                <Text style={styles.photoRemoveText}>{tTag('removePhoto')}</Text>
              </TouchableOpacity>
            </>
          )}

          <View style={styles.list}>
            {!isCraving && notePhotosSupported && !photoUri && (
              <TouchableOpacity style={[styles.optionRow, styles.optionWrap]} onPress={choosePhoto} activeOpacity={0.7} accessibilityRole="button">
                <Ionicons name="camera-outline" size={18} color={colors.textSecondary} />
                <Text style={[styles.optionLabel, { flex: 1 }]}>{tTag('addPhoto')}</Text>
                <Ionicons name={forward} size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            )}
            <OptionRow
              icon="reader-outline"
              label={t('addDetails')}
              open={openSection === 'details'}
              summary={details.trim() || undefined}
              onPress={() => toggleSection('details')}
              forwardIcon={forward}
            >
              <TextInput
                style={[styles.detailsInput, isRTL && styles.inputRTL]}
                value={details}
                onChangeText={setDetails}
                placeholder={t('detailsPlaceholder')}
                placeholderTextColor={colors.textSecondary}
                multiline
              />
            </OptionRow>

            {!isCraving && <>
            <OptionRow
              icon="calendar-outline"
              label={t('addToNextAppointment')}
              open={openSection === 'appointment'}
              summary={appointmentTitle}
              onPress={() => toggleSection('appointment')}
              forwardIcon={forward}
            >
              {upcomingAppointments.length === 0 ? (
                <Text style={styles.emptyOptionText}>{t('noUpcomingAppointments')}</Text>
              ) : (
                <View style={styles.appointmentList}>
                  {upcomingAppointments.map(item => {
                    const selected = appointmentId === item.id
                    return (
                      <TouchableOpacity
                        key={item.id}
                        style={[styles.appointmentRow, selected && styles.appointmentRowSelected]}
                        onPress={() => pickAppointment(item.id, getItemTitle(item))}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={styles.appointmentTitle}>{getItemTitle(item)}</Text>
                          <Text style={styles.appointmentDate}>
                            {item.status === 'scheduled' && item.scheduledAt ? formatDate(item.scheduledAt) : t('bookBy', { date: formatDate(item.bookBy) })}
                          </Text>
                        </View>
                        {selected && <Ionicons name="checkmark-circle" size={20} color={colors.primary} />}
                      </TouchableOpacity>
                    )
                  })}
                </View>
              )}
            </OptionRow>

            <OptionRow
              icon="pricetag-outline"
              label={t('addTag')}
              open={openSection === 'tags'}
              summary={tags.length > 0 ? tags.map(tagLabel).join(', ') : undefined}
              onPress={() => toggleSection('tags')}
              forwardIcon={forward}
            >
              <View style={styles.tagGrid}>
                {SUGGESTED_TAGS.map(tag => {
                  const selected = tags.includes(tag)
                  return (
                    <TouchableOpacity
                      key={tag}
                      style={[styles.tagChip, selected && styles.tagChipActive]}
                      onPress={() => toggleTag(tag)}
                    >
                      <Text style={[styles.tagChipText, selected && styles.tagChipTextActive]}>{tagLabel(tag)}</Text>
                    </TouchableOpacity>
                  )
                })}
              </View>
            </OptionRow>

            </>}

            <TouchableOpacity style={styles.optionRow} onPress={() => setSharedWithPartner(v => !v)} activeOpacity={0.7}>
              <Ionicons name="people-outline" size={18} color={colors.textSecondary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.optionLabel}>{t('shareWithPartner')}</Text>
                {sharedWithPartner && <Text style={styles.optionSummary}>{t(waiting ? 'shareWithPartnerLater' : 'shareWithPartnerOn')}</Text>}
              </View>
              <Ionicons
                name={sharedWithPartner ? 'checkmark-circle' : 'ellipse-outline'}
                size={20}
                color={sharedWithPartner ? colors.sageDeep : colors.textSecondary}
              />
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={[styles.saveBtn, !text.trim() && styles.saveBtnDisabled]} onPress={save} disabled={!text.trim() || saving}>
            <Text style={styles.saveBtnText}>{t('save')}</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.deleteBtn} onPress={confirmDelete}>
            <Ionicons name="trash-outline" size={15} color={colors.urgent} />
            <Text style={styles.deleteBtnText}>{t(isCraving ? 'deleteCraving' : 'deleteEntry')}</Text>
          </TouchableOpacity>

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

function OptionRow({ icon, label, open, summary, onPress, forwardIcon, children, last }: {
  icon: IoniconsName
  label: string
  open: boolean
  summary?: string
  onPress: () => void
  forwardIcon: IoniconsName
  children: React.ReactNode
  last?: boolean
}) {
  return (
    <View style={!last && styles.optionWrap}>
      <TouchableOpacity style={styles.optionRow} onPress={onPress} activeOpacity={0.7}>
        <Ionicons name={icon} size={18} color={colors.textSecondary} />
        <View style={{ flex: 1 }}>
          <Text style={styles.optionLabel}>{label}</Text>
          {!!summary && !open && <Text style={styles.optionSummary} numberOfLines={1}>{summary}</Text>}
        </View>
        <Ionicons name={open ? 'chevron-down' : forwardIcon} size={18} color={colors.textSecondary} />
      </TouchableOpacity>
      {open && <View style={styles.optionBody}>{children}</View>}
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header:  { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.xs, paddingTop: spacing.md },
  backBtn: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },

  titleBlock: { paddingHorizontal: spacing.md, marginTop: spacing.xs, marginBottom: spacing.sm },
  pageTitle:  { fontFamily: fonts.headlineBold, fontSize: 26, color: colors.textPrimary, lineHeight: 31 },

  notFound:     { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  notFoundText: { fontSize: 14, color: colors.textSecondary },

  scroll: { paddingHorizontal: spacing.md, paddingBottom: 56, paddingTop: spacing.xs },

  inputRow: { backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.xl, paddingHorizontal: 16, paddingVertical: 14, marginBottom: spacing.sm },
  input:    { fontSize: 16, color: colors.textPrimary, minHeight: 70, textAlignVertical: 'top', padding: 0, textAlign: 'left' },
  inputRTL: { textAlign: 'right' },

  typeToggle:      { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.xs },
  typeChip:        { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 38, paddingHorizontal: 12, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border },
  typeChipActive:  { backgroundColor: colors.peach, borderColor: colors.peachDeep },
  typeChipText:    { fontSize: 13, fontWeight: '500', color: colors.textPrimary },

  photo:       { width: '100%', height: 260, borderRadius: radius.lg, marginTop: spacing.xs },
  photoRemove: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, alignSelf: 'flex-start' },
  photoRemoveText: { fontSize: 13.5, color: colors.textMuted },

  list:       { borderTopWidth: 1, borderTopColor: colors.border, marginBottom: spacing.md },
  optionWrap: { borderBottomWidth: 1, borderBottomColor: colors.border },
  optionRow:  { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 13 },
  optionLabel:   { fontSize: 15, color: colors.textPrimary },
  optionSummary: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  optionBody: { paddingBottom: spacing.sm },

  detailsInput: { fontSize: 14, color: colors.textPrimary, minHeight: 60, textAlignVertical: 'top', backgroundColor: colors.background, borderRadius: radius.md, padding: spacing.sm, textAlign: 'left' },

  emptyOptionText: { fontSize: 13, color: colors.textSecondary, lineHeight: 18 },

  appointmentList: { gap: 6 },
  appointmentRow:  { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.background },
  appointmentRowSelected: { backgroundColor: colors.peach },
  appointmentTitle: { fontSize: 13.5, fontWeight: '600', color: colors.textPrimary },
  appointmentDate:  { fontSize: 11.5, color: colors.textSecondary, marginTop: 1 },

  tagGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tagChip:        { paddingHorizontal: 13, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border },
  tagChipActive:  { backgroundColor: colors.primary, borderColor: colors.primary },
  tagChipText:        { fontSize: 12.5, fontWeight: '600', color: colors.textSecondary },
  tagChipTextActive:  { color: '#fff' },

  saveBtn:     { backgroundColor: colors.textPrimary, borderRadius: radius.pill, paddingVertical: 16, alignItems: 'center' },
  saveBtnDisabled: { opacity: 0.5 },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },

  deleteBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: spacing.sm, marginTop: spacing.xs },
  deleteBtnText: { fontSize: 13.5, fontWeight: '700', color: colors.urgent },
})

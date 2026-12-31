import { useCallback, useEffect, useRef, useState } from 'react'
import { View, TouchableOpacity, StyleSheet, ScrollView, Alert, AccessibilityInfo } from 'react-native'
import { Image } from 'expo-image'
import * as ImagePicker from 'expo-image-picker'
import * as Sharing from 'expo-sharing'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { Text } from '../components/Text'
import { CropPhoto } from '../components/CropPhoto'
import { BumpGrowth } from '../components/illustrations'
import { colors, spacing, radius, fonts } from '../lib/theme'
import { useUpdates } from '../lib/updates'
import { goBack } from '../lib/navigation'
import { showAlert } from '../lib/alert'
import { currentRole, loadLMP } from '../lib/carePlan'
import type { Crop, Size } from '../lib/cropMath'
import { gestationalAge } from '../lib/pregnancy'
import { lastSeenPrevious } from '../lib/previousPregnancies'
import { getDateLocale } from '../lib/i18n/dateLocale'
import { useDirectionalIcon } from '../lib/i18n/useDirectionalIcon'
import {
  addBumpPhoto, bumpPhotosSupported, cropBumpPhoto, deleteBumpPhoto, forgetCropCopy, loadBumpPhotos, photoDate, prepareToCrop,
  redateBumpPhoto, reopenToCrop, type BumpPhoto,
} from '../lib/bumpPhotos'

const WEEK_MS = 7 * 24 * 60 * 60 * 1000
const FRAME_MS = 900

type Cropping = { photo: Size & { uri: string }; guide?: string; title: string; answer: (crop: Crop | null | 'cancel') => void }

export default function BumpPhotosScreen() {
  const router = useRouter()
  const { t } = useTranslation('bumpPhotos')
  const { t: tCommon } = useTranslation('common')
  const { back: backIcon } = useDirectionalIcon()
  const [photos, setPhotos] = useState<BumpPhoto[] | null>(null)
  const [lmp, setLmp] = useState<Date | null>(null)
  const [shown, setShown] = useState(0)
  // Set while comparing: the photo on the first side, with `shown` on the second.
  const [versus, setVersus] = useState<number | null>(null)
  const [pickingFirst, setPickingFirst] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [busy, setBusy] = useState(false)
  const [fade, setFade] = useState(true)
  const [cropping, setCropping] = useState<Cropping | null>(null)
  const updates = useUpdates()
  // Set for an earlier pregnancy, which is read only.
  const { previous } = useLocalSearchParams<{ previous?: string }>()
  const strip = useRef<ScrollView>(null)

  useFocusEffect(useCallback(() => {
    currentRole().then(role => { if (role === 'partner' || !bumpPhotosSupported) router.replace('/(tabs)') })
    if (previous) {
      const earlier = lastSeenPrevious().find(p => p.id === previous)
      if (!earlier) return router.replace('/profile')
      setLmp(earlier.lmp)
    } else loadLMP().then(setLmp)
    show(null)
    AccessibilityInfo.isReduceMotionEnabled().then(reduced => setFade(!reduced))
    return () => setPlaying(false)
  }, []))

  useEffect(() => {
    if (!playing || !photos) return
    const timer = setTimeout(() => {
      if (shown < photos.length - 1) setShown(shown + 1)
      else setPlaying(false)
    }, FRAME_MS)
    return () => clearTimeout(timer)
  }, [playing, shown, photos])

  /** Reloads and selects `photo`, or the newest one. */
  async function show(photo: BumpPhoto | null) {
    const all = await loadBumpPhotos(previous)
    const index = photo ? all.findIndex(p => p.uri === photo.uri) : -1
    setPhotos(all)
    setShown(index >= 0 ? index : Math.max(0, all.length - 1))
    setVersus(null)
  }

  if (!photos || !lmp) return <SafeAreaView style={styles.container} />

  const now = Date.now()
  const weekOf = (at: number) => gestationalAge(lmp, new Date(at)).weeks
  const thisWeek = weekOf(now)
  const weekLabel = (photo: BumpPhoto) => t('week', { week: weekOf(photo.takenAt) })
  const photo = photos[shown]
  const comparing = versus !== null

  async function guarded(work: () => Promise<void>) {
    setBusy(true)
    try { await work() } catch { showAlert(t('error'), t('errorBody')) }
    setBusy(false)
  }

  /** Shows the crop screen, then runs `save` with her answer. Resolves to null if she closed it. */
  async function withCrop(whole: Size & { uri: string }, takenAt: number, title: string, save: (whole: Size & { uri: string }, crop: Crop | null) => Promise<BumpPhoto>, except?: BumpPhoto) {
    try {
      const others = (await loadBumpPhotos()).filter(p => p.uri !== except?.uri)
      // The week before if there is one, or else the first one after.
      const guide = others.filter(p => p.takenAt <= takenAt).pop() ?? others[0]
      const crop = await new Promise<Crop | null | 'cancel'>(answer => setCropping({ photo: whole, guide: guide?.uri, title, answer }))
      return crop === 'cancel' ? null : await save(whole, crop)
    } finally {
      forgetCropCopy(whole.uri)
    }
  }

  const cropAgain = () => guarded(async () => {
    try {
      const saved = await withCrop(await reopenToCrop(photo), photo.takenAt, weekLabel(photo), (whole, crop) => cropBumpPhoto(photo, whole, crop), photo)
      if (saved) await show(saved)
    } finally {
      setCropping(null)
    }
  })

  const importPhotos = () => guarded(async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, exif: true, quality: 1 })
    if (result.canceled) return
    let undated: BumpPhoto | null = null
    let added: BumpPhoto | null = null
    const total = result.assets.length
    try {
      for (const [i, asset] of result.assets.entries()) {
        const at = photoDate(asset.exif, lmp!, Date.now())
        const title = total > 1 ? t('cropStep', { n: i + 1, total }) : t('crop')
        const saved = await withCrop(await prepareToCrop(asset.uri), at ?? Date.now(), title, (whole, crop) => addBumpPhoto(whole, at ?? Date.now(), crop))
        if (!saved) break
        added = saved
        if (at === null) undated = saved
      }
    } finally {
      setCropping(null)
      if (added) await show(undated ?? added)
    }
    if (undated) showAlert(t('undatedTitle'), t('undatedBody'))
  })

  const moveWeek = (by: 1 | -1) => guarded(async () => show(await redateBumpPhoto(photo, Math.min(Date.now(), photo.takenAt + by * WEEK_MS))))

  const share = () => guarded(async () => {
    if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(photo.uri, { mimeType: 'image/jpeg', UTI: 'public.jpeg' })
  })

  function confirmDelete() {
    Alert.alert(t('deleteTitle'), t('deleteBody'), [
      { text: tCommon('cancel'), style: 'cancel' },
      { text: t('delete'), style: 'destructive', onPress: () => guarded(async () => { await deleteBumpPhoto(photo); await show(null) }) },
    ])
  }

  function pick(index: number) {
    setPlaying(false)
    if (comparing && pickingFirst) setVersus(index)
    else setShown(index)
  }

  function play() {
    setVersus(null)
    setShown(0)
    setPlaying(true)
    strip.current?.scrollTo({ x: 0 })
  }

  function side(index: number, first: boolean) {
    const active = pickingFirst === first
    return (
      <TouchableOpacity
        style={styles.half}
        activeOpacity={0.9}
        onPress={() => setPickingFirst(first)}
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        accessibilityLabel={t('changeSide', { week: weekLabel(photos![index]) })}
      >
        <Image source={photos![index].uri} style={[styles.halfPhoto, active && styles.halfActive]} contentFit="cover" />
        <Text style={styles.halfLabel}>{weekLabel(photos![index])}</Text>
      </TouchableOpacity>
    )
  }

  if (cropping) return <CropPhoto key={cropping.photo.uri} photo={cropping.photo} guide={cropping.guide} title={cropping.title} onDone={cropping.answer} onCancel={() => cropping.answer('cancel')} />

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => goBack(router, '/(tabs)')} hitSlop={8} accessibilityRole="button" accessibilityLabel={tCommon('back')}>
          <Ionicons name={backIcon} size={26} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('title')}</Text>
        <View style={{ width: 26 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {!photo ? (
          <View style={styles.empty}>
            <BumpGrowth width={260} />
            <Text style={styles.emptyTitle}>{t('emptyTitle')}</Text>
            <Text style={styles.emptyBody}>{t('emptyBody')}</Text>
          </View>
        ) : (
          <>
            {comparing ? (
              <View style={styles.halves}>{side(versus, true)}{side(shown, false)}</View>
            ) : (
              <View>
                <Image
                  source={photo.uri}
                  style={styles.photo}
                  contentFit="cover"
                  transition={playing && fade ? 450 : 0}
                  accessible
                  accessibilityLabel={t('photoLabel', { week: weekLabel(photo) })}
                />
                <View style={styles.badge}><Text style={styles.badgeText}>{weekLabel(photo)}</Text></View>
              </View>
            )}

            <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.stripContent}>
              {photos.map((p, i) => {
                const selected = i === (comparing && pickingFirst ? versus : shown)
                return (
                  <TouchableOpacity key={p.uri} onPress={() => pick(i)} activeOpacity={0.8} accessibilityRole="button" accessibilityState={{ selected }} accessibilityLabel={weekLabel(p)}>
                    <Image source={p.uri} style={[styles.thumb, selected && styles.thumbSelected]} contentFit="cover" />
                    <Text style={styles.thumbWeek}>{weekOf(p.takenAt)}</Text>
                  </TouchableOpacity>
                )
              })}
            </ScrollView>

            {photos.length > 1 && (
              <View style={styles.modes}>
                <Action icon={playing ? 'pause' : 'play'} label={t(playing ? 'pause' : 'play')} onPress={() => (playing ? setPlaying(false) : play())} />
                <Action
                  icon="git-compare-outline"
                  label={t(comparing ? 'single' : 'compare')}
                  onPress={() => {
                    setPlaying(false)
                    setPickingFirst(false)
                    if (!comparing && shown === 0) setShown(photos.length - 1)
                    setVersus(comparing ? null : 0)
                  }}
                />
              </View>
            )}

            {!comparing && !playing && (
              <View style={styles.details}>
                <View style={styles.weekRow}>
                  <Text style={styles.date}>{new Date(photo.takenAt).toLocaleDateString(getDateLocale(), { day: 'numeric', month: 'long' })}</Text>
                  {!previous && <TouchableOpacity style={styles.stepBtn} disabled={busy || weekOf(photo.takenAt) <= 0} onPress={() => moveWeek(-1)} accessibilityRole="button" accessibilityLabel={t('weekEarlier')}>
                    <Ionicons name="remove" size={20} color={colors.textPrimary} />
                  </TouchableOpacity>}
                  <Text style={styles.weekValue}>{weekLabel(photo)}</Text>
                  {!previous && <TouchableOpacity style={[styles.stepBtn, weekOf(photo.takenAt) >= thisWeek && styles.disabled]} disabled={busy || weekOf(photo.takenAt) >= thisWeek} onPress={() => moveWeek(1)} accessibilityRole="button" accessibilityLabel={t('weekLater')}>
                    <Ionicons name="add" size={20} color={colors.textPrimary} />
                  </TouchableOpacity>}
                </View>
                <View style={styles.modes}>
                  <Action icon="share-outline" label={t('share')} onPress={share} />
                  {!previous && <Action icon="crop-outline" label={t('crop')} onPress={cropAgain} disabled={busy} />}
                  {!previous && <Action icon="trash-outline" label={t('delete')} onPress={confirmDelete} />}
                </View>
              </View>
            )}
          </>
        )}
        <Text style={styles.note}>{t('privacy')}</Text>
      </ScrollView>

      {updates === 'on' && !previous && <View style={styles.footer}>
        <TouchableOpacity style={styles.importBtn} onPress={importPhotos} disabled={busy} activeOpacity={0.8} accessibilityRole="button">
          <Text style={styles.importText}>{t('import')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.takeBtn} onPress={() => router.push('/bump-camera')} disabled={busy} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={t('take', { week: thisWeek })}>
          <Ionicons name="camera-outline" size={19} color="#fff" />
          <Text style={styles.takeText}>{t('take', { week: thisWeek })}</Text>
        </TouchableOpacity>
      </View>}
    </SafeAreaView>
  )
}

function Action({ icon, label, onPress, disabled }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <TouchableOpacity style={styles.action} onPress={onPress} disabled={disabled} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={label}>
      <Ionicons name={icon} size={17} color={colors.textPrimary} />
      <Text style={styles.actionText}>{label}</Text>
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: colors.background },
  header:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  headerTitle: { fontFamily: fonts.headline, fontSize: 17, color: colors.textPrimary },
  scroll:      { paddingHorizontal: spacing.md, paddingBottom: spacing.lg },

  empty:      { alignItems: 'center', paddingTop: spacing.lg, gap: spacing.sm },
  emptyTitle: { fontFamily: fonts.headlineBold, fontSize: 24, lineHeight: 32, color: colors.textPrimary, textAlign: 'center', marginTop: spacing.sm },
  emptyBody:  { fontSize: 15, lineHeight: 22, color: colors.textPrimary, textAlign: 'center' },

  photo:     { width: '100%', aspectRatio: 3 / 4, borderRadius: radius.xl, backgroundColor: colors.peach },
  badge:     { position: 'absolute', bottom: 14, alignSelf: 'center', backgroundColor: colors.background, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 7 },
  badgeText: { fontFamily: fonts.headline, fontSize: 15, lineHeight: 22, color: colors.textPrimary },

  halves:     { flexDirection: 'row', gap: spacing.xs },
  half:       { flex: 1, alignItems: 'center', gap: 6 },
  halfPhoto:  { width: '100%', aspectRatio: 9 / 16, borderRadius: radius.lg, backgroundColor: colors.peach, borderWidth: 3, borderColor: 'transparent' },
  halfActive: { borderColor: colors.primary },
  halfLabel:  { fontFamily: fonts.headline, fontSize: 15, lineHeight: 22, color: colors.textPrimary },

  strip:         { marginHorizontal: -spacing.md, marginTop: spacing.sm, flexGrow: 0 },
  stripContent:  { paddingHorizontal: spacing.md, gap: spacing.xs },
  thumb:         { width: 54, height: 72, borderRadius: radius.sm, backgroundColor: colors.peach, borderWidth: 2, borderColor: 'transparent' },
  thumbSelected: { borderColor: colors.primary },
  thumbWeek:     { fontSize: 12.5, fontWeight: '600', color: colors.textSecondary, textAlign: 'center', marginTop: 2 },

  modes:      { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.sm },
  action:     { flex: 1, minHeight: 46, flexDirection: 'row', gap: 7, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  actionText: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },

  details:   { marginTop: spacing.xs },
  weekRow:   { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: 52 },
  date:      { flex: 1, fontSize: 14, color: colors.textSecondary },
  weekValue: { minWidth: 76, fontSize: 15, fontWeight: '700', color: colors.textPrimary, textAlign: 'center' },
  stepBtn:   { width: 44, height: 44, borderRadius: radius.pill, backgroundColor: colors.neutralChip, alignItems: 'center', justifyContent: 'center' },
  disabled:  { opacity: 0.4 },

  note: { fontSize: 12.5, lineHeight: 18, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.md },

  footer:     { flexDirection: 'row', gap: spacing.xs, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.background },
  importBtn:  { minHeight: 52, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.peach },
  importText: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  takeBtn:    { flex: 1, minHeight: 52, flexDirection: 'row', gap: spacing.xs, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.textPrimary, paddingHorizontal: spacing.sm },
  takeText:   { flexShrink: 1, fontSize: 14, fontWeight: '700', color: '#fff', textAlign: 'center' },
})

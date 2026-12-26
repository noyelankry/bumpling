import { useEffect, useRef, useState } from 'react'
import { View, TouchableOpacity, StyleSheet, ActivityIndicator, Linking } from 'react-native'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { Image } from 'expo-image'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { Text } from '../components/Text'
import { colors, spacing, radius, fonts } from '../lib/theme'
import { goBack } from '../lib/navigation'
import { showAlert } from '../lib/alert'
import { addBumpPhoto, loadBumpPhotos, loadBumpSettings, saveBumpSettings, type BumpSettings } from '../lib/bumpPhotos'

const DELAYS = [0, 3, 10]

export default function BumpCameraScreen() {
  const router = useRouter()
  const { t } = useTranslation('bumpPhotos')
  const { t: tCommon } = useTranslation('common')
  const [permission, askPermission] = useCameraPermissions()
  const camera = useRef<CameraView>(null)
  const [facing, setFacing] = useState<BumpSettings['facing'] | null>(null)
  const [previous, setPrevious] = useState<string | null>(null)
  const [guide, setGuide] = useState(true)
  const [delay, setDelay] = useState(0)
  const [countdown, setCountdown] = useState<number | null>(null)
  const [ready, setReady] = useState(false)
  const [taking, setTaking] = useState(false)
  const [taken, setTaken] = useState<{ uri: string; width: number } | null>(null)
  const close = () => goBack(router, '/bump-photos')

  useEffect(() => {
    loadBumpSettings().then(s => setFacing(s.facing))
    loadBumpPhotos().then(all => setPrevious(all[all.length - 1]?.uri ?? null))
  }, [])

  useEffect(() => {
    if (countdown === null) return
    if (countdown === 0) { setCountdown(null); capture(); return }
    const timer = setTimeout(() => setCountdown(countdown - 1), 1000)
    return () => clearTimeout(timer)
  }, [countdown])

  // Never leave the shutter locked if the ready signal doesn't come.
  useEffect(() => {
    if (taken || !permission?.granted) return
    const timer = setTimeout(() => setReady(true), 2000)
    return () => clearTimeout(timer)
  }, [taken, permission?.granted])

  async function capture() {
    setTaking(true)
    try {
      const shot = await camera.current?.takePictureAsync({ quality: 0.9 })
      if (shot) setTaken(shot)
    } catch {
      showAlert(t('error'), t('cameraFailed'))
    }
    setTaking(false)
  }

  async function keep() {
    if (!taken) return
    setTaking(true)
    try {
      await addBumpPhoto(taken, Date.now())
      close()
    } catch {
      setTaking(false)
      showAlert(t('error'), t('errorBody'))
    }
  }

  function flip() {
    const next = facing === 'front' ? 'back' : 'front'
    setFacing(next)
    saveBumpSettings({ facing: next })
  }

  if (!permission || !facing) return <View style={styles.container} />

  if (!permission.granted) {
    return (
      <SafeAreaView style={[styles.container, styles.ask]}>
        <Text style={styles.askTitle}>{t('cameraTitle')}</Text>
        <Text style={styles.askBody}>{t(permission.canAskAgain ? 'cameraBody' : 'cameraBlocked')}</Text>
        <TouchableOpacity style={styles.light} accessibilityRole="button" onPress={() => (permission.canAskAgain ? askPermission() : Linking.openSettings())}>
          <Text style={styles.lightText}>{t(permission.canAskAgain ? 'cameraAllow' : 'cameraSettings')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.plain} accessibilityRole="button" onPress={close}>
          <Text style={styles.plainText}>{tCommon('cancel')}</Text>
        </TouchableOpacity>
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.top}>
        <TouchableOpacity onPress={close} hitSlop={10} accessibilityRole="button" accessibilityLabel={tCommon('cancel')}>
          <Ionicons name="close" size={28} color="#fff" />
        </TouchableOpacity>
      </View>

      <View style={styles.frame}>
        {taken ? (
          <Image source={taken.uri} style={StyleSheet.absoluteFill} contentFit="cover" accessible accessibilityLabel={t('newPhoto')} />
        ) : (
          <>
            {/* Mirrored like the preview, so the saved photo lines up with next week's guide. */}
            <CameraView ref={camera} style={StyleSheet.absoluteFill} facing={facing} mirror={facing === 'front'} onCameraReady={() => setReady(true)} onMountError={() => showAlert(t('error'), t('cameraFailed'))} />
            {guide && previous && <Image source={previous} style={[StyleSheet.absoluteFill, styles.ghost]} contentFit="cover" pointerEvents="none" />}
            {countdown !== null && <Text style={styles.countdown} accessibilityLiveRegion="assertive">{countdown}</Text>}
          </>
        )}
      </View>

      <Text style={styles.hint}>{t(taken ? 'keepHint' : previous ? 'guideHint' : 'firstHint')}</Text>

      {taken ? (
        <View style={styles.decide}>
          <TouchableOpacity style={styles.plain} accessibilityRole="button" disabled={taking} onPress={() => { setReady(false); setTaken(null) }}>
            <Text style={styles.plainText}>{t('retake')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.light} accessibilityRole="button" disabled={taking} onPress={keep}>
            {taking ? <ActivityIndicator color={colors.textPrimary} /> : <Text style={styles.lightText}>{t('keep')}</Text>}
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.controls}>
          <TouchableOpacity style={styles.tool} accessibilityRole="button" accessibilityLabel={t('timer', { n: delay })} onPress={() => setDelay(DELAYS[(DELAYS.indexOf(delay) + 1) % DELAYS.length])}>
            <Ionicons name="timer-outline" size={24} color="#fff" />
            <Text style={styles.toolText}>{delay ? t('seconds', { n: delay }) : t('off')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.shutter, (!ready || taking) && styles.disabled]}
            disabled={!ready || taking}
            onPress={() => (countdown !== null ? setCountdown(null) : delay ? setCountdown(delay) : capture())}
            accessibilityRole="button"
            accessibilityLabel={t(countdown !== null ? 'stopTimer' : 'shutter')}
          >
            {countdown !== null ? <Ionicons name="stop" size={26} color={colors.textPrimary} /> : <View style={styles.shutterInner} />}
          </TouchableOpacity>
          <View style={styles.toolGroup}>
            {previous && (
              <TouchableOpacity style={styles.tool} accessibilityRole="switch" accessibilityState={{ checked: guide }} accessibilityLabel={t('guide')} onPress={() => setGuide(!guide)}>
                <Ionicons name={guide ? 'layers' : 'layers-outline'} size={24} color="#fff" />
                <Text style={styles.toolText}>{t(guide ? 'on' : 'off')}</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.tool} accessibilityRole="button" accessibilityLabel={t('flip')} onPress={flip}>
              <Ionicons name="camera-reverse-outline" size={24} color="#fff" />
              <Text style={styles.toolText}>{t(facing)}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#17120F' },
  top:       { paddingHorizontal: 20, height: 48, justifyContent: 'center', alignItems: 'flex-start' },
  frame:     { width: '100%', aspectRatio: 3 / 4, overflow: 'hidden', backgroundColor: '#000' },
  ghost:     { opacity: 0.35 },
  countdown: { position: 'absolute', alignSelf: 'center', top: '34%', fontFamily: fonts.headlineBold, fontSize: 120, lineHeight: 160, color: '#fff', textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 12, textAlign: 'center' },
  hint:      { fontSize: 14, lineHeight: 20, color: '#fff', textAlign: 'center', paddingHorizontal: spacing.md, marginTop: spacing.sm },

  controls:     { flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20 },
  tool:         { minWidth: 48, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 2 },
  toolGroup:    { flex: 1, flexDirection: 'row', justifyContent: 'flex-end', gap: 6 },
  toolText:     { fontSize: 12, fontWeight: '600', color: '#fff', textAlign: 'center' },
  shutter:      { position: 'absolute', left: '50%', marginLeft: -38, width: 76, height: 76, borderRadius: 38, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  shutterInner: { width: 64, height: 64, borderRadius: 32, borderWidth: 2, borderColor: '#17120F' },
  disabled:     { opacity: 0.4 },

  decide:    { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingHorizontal: spacing.md },
  light:     { minHeight: 52, minWidth: 150, paddingHorizontal: 24, borderRadius: radius.pill, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  lightText: { fontSize: 15, fontWeight: '700', color: colors.textPrimary, textAlign: 'center' },
  plain:     { minHeight: 52, minWidth: 120, alignItems: 'center', justifyContent: 'center' },
  plainText: { fontSize: 15, fontWeight: '700', color: '#fff', textAlign: 'center' },

  ask:      { alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md, gap: spacing.sm },
  askTitle: { fontFamily: fonts.headlineBold, fontSize: 24, lineHeight: 32, color: '#fff', textAlign: 'center' },
  askBody:  { fontSize: 15, lineHeight: 22, color: '#fff', textAlign: 'center' },
})

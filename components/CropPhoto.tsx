// Full screen: move and zoom a photo inside the frame every bump photo shares.
import { useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, Animated, BackHandler, PanResponder, StyleSheet, TouchableOpacity, View, type GestureResponderEvent } from 'react-native'
import { Image } from 'expo-image'
import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { Text } from './Text'
import { cropOf, filling, keepInside, START, zoomAround, type Crop, type CropView, type Size } from '../lib/cropMath'
import { colors, fonts, radius, spacing } from '../lib/theme'

const ZOOM_STEP = 1.25

type Props = {
  photo: Size & { uri: string }
  /** Another week's photo, shown faintly to line up with. */
  guide?: string
  title: string
  /** `null` keeps the whole photo. */
  onDone: (crop: Crop | null) => void
  onCancel: () => void
}

export function CropPhoto({ photo, guide, title, onDone, onCancel }: Props) {
  const { t } = useTranslation('bumpPhotos')
  const { t: tCommon } = useTranslation('common')
  const [frame, setFrame] = useState<Size | null>(null)
  const [showGuide, setShowGuide] = useState(true)
  const [saving, setSaving] = useState(false)
  const box = useRef<View>(null)
  const middle = useRef({ x: 0, y: 0 })
  const view = useRef<CropView>(START)
  const [move] = useState(() => ({ x: new Animated.Value(0), y: new Animated.Value(0), zoom: new Animated.Value(1) }))

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => { if (!saving) onCancel(); return true })
    return () => back.remove()
  }, [saving, onCancel])

  function place(next: CropView) {
    if (!frame) return
    view.current = keepInside(next, photo, frame)
    move.x.setValue(view.current.x)
    move.y.setValue(view.current.y)
    move.zoom.setValue(view.current.zoom)
  }

  const fingers = useMemo(() => {
    let last: { count: number; x: number; y: number; apart: number } | null = null
    const read = ({ nativeEvent: { touches, pageX, pageY } }: GestureResponderEvent) => {
      const [a, b] = touches
      if (!a || !b) return { count: 1, x: a?.pageX ?? pageX, y: a?.pageY ?? pageY, apart: 0 }
      return { count: 2, x: (a.pageX + b.pageX) / 2, y: (a.pageY + b.pageY) / 2, apart: Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) }
    }
    return PanResponder.create({
      onStartShouldSetPanResponder: () => !saving,
      onMoveShouldSetPanResponder: () => !saving,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: event => {
        last = read(event)
        box.current?.measure((_x, _y, width, height, left, top) => { middle.current = { x: left + width / 2, y: top + height / 2 } })
      },
      onPanResponderMove: event => {
        const now = read(event)
        // A finger was added or lifted: go on from here, without a jump.
        if (last?.count === now.count) {
          const dragged = { ...view.current, x: view.current.x + now.x - last.x, y: view.current.y + now.y - last.y }
          place(last.apart && now.apart ? zoomAround(dragged, now.apart / last.apart, now.x - middle.current.x, now.y - middle.current.y) : dragged)
        }
        last = now
      },
    })
  }, [frame, photo, saving])

  function done(crop: Crop | null) {
    setSaving(true)
    onDone(crop)
  }

  const shown = frame && filling(photo, frame)
  const zoom = (by: number) => place(zoomAround(view.current, by, 0, 0))

  return (
    <SafeAreaView style={styles.container}>
      {/* The swipe back would fight with dragging the photo. */}
      <Stack.Screen options={{ gestureEnabled: false }} />
      <StatusBar style="light" />
      <View style={styles.top}>
        <TouchableOpacity onPress={onCancel} disabled={saving} hitSlop={10} accessibilityRole="button" accessibilityLabel={tCommon('cancel')}>
          <Ionicons name="close" size={28} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.title}>{title}</Text>
        <View style={{ width: 28 }} />
      </View>

      <View
        style={styles.area}
        onLayout={({ nativeEvent: { layout } }) => {
          const width = Math.min(layout.width, layout.height * 3 / 4)
          view.current = START
          move.x.setValue(0); move.y.setValue(0); move.zoom.setValue(1)
          setFrame({ width, height: width * 4 / 3 })
        }}
      >
        {frame && shown && (
          <View ref={box} style={[styles.frame, frame]} {...fingers.panHandlers} testID="crop-frame">
            <Animated.View
              style={{
                position: 'absolute', left: (frame.width - shown.width) / 2, top: (frame.height - shown.height) / 2, ...shown,
                transform: [{ translateX: move.x }, { translateY: move.y }, { scale: move.zoom }],
              }}
            >
              <Image source={photo.uri} style={StyleSheet.absoluteFill} contentFit="fill" accessible accessibilityLabel={title} />
            </Animated.View>
            {guide && showGuide && <Image source={guide} style={[StyleSheet.absoluteFill, styles.ghost]} contentFit="cover" pointerEvents="none" />}
          </View>
        )}
      </View>

      <Text style={styles.hint}>{t(guide && showGuide ? 'cropGuideHint' : 'cropHint')}</Text>

      <View style={styles.tools}>
        <Tool icon="remove" label={t('zoomOut')} onPress={() => zoom(1 / ZOOM_STEP)} />
        <Tool icon="add" label={t('zoomIn')} onPress={() => zoom(ZOOM_STEP)} />
        {guide && <Tool icon={showGuide ? 'layers' : 'layers-outline'} label={t('cropGuide')} onPress={() => setShowGuide(!showGuide)} checked={showGuide} />}
      </View>

      <View style={styles.decide}>
        <TouchableOpacity style={styles.plain} accessibilityRole="button" disabled={saving} onPress={() => done(null)}>
          <Text style={styles.plainText}>{t('cropSkip')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.light} accessibilityRole="button" disabled={saving || !frame} onPress={() => done(cropOf(view.current, photo, frame!))}>
          {saving ? <ActivityIndicator color={colors.textPrimary} /> : <Text style={styles.lightText}>{t('cropDone')}</Text>}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  )
}

function Tool({ icon, label, onPress, checked }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; onPress: () => void; checked?: boolean }) {
  return (
    <TouchableOpacity style={styles.tool} onPress={onPress} accessibilityRole={checked === undefined ? 'button' : 'switch'} accessibilityState={{ checked }} accessibilityLabel={label}>
      <Ionicons name={icon} size={24} color="#fff" />
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#17120F' },
  top:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, height: 48 },
  title:     { fontFamily: fonts.headline, fontSize: 17, color: '#fff', textAlign: 'center' },
  area:      { flex: 1, alignItems: 'center', justifyContent: 'center' },
  frame:     { overflow: 'hidden', backgroundColor: '#000' },
  ghost:     { opacity: 0.35 },
  hint:      { fontSize: 14, lineHeight: 20, color: '#fff', textAlign: 'center', paddingHorizontal: spacing.md, marginTop: spacing.sm },
  tools:     { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm, marginTop: spacing.xs },
  tool:      { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.14)' },
  decide:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  light:     { minHeight: 52, minWidth: 150, paddingHorizontal: 24, borderRadius: radius.pill, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  lightText: { fontSize: 15, fontWeight: '700', color: colors.textPrimary, textAlign: 'center' },
  plain:     { minHeight: 52, minWidth: 120, alignItems: 'center', justifyContent: 'center' },
  plainText: { fontSize: 15, fontWeight: '700', color: '#fff', textAlign: 'center' },
})

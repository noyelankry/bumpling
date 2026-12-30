import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { AccessibilityInfo, Animated, Platform, ScrollView, StyleSheet, TouchableOpacity, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native'
import { useTranslation } from 'react-i18next'
import { Text } from './Text'
import { MarkerScribble } from './PenIcon'
import { FIRST_SIZE_WEEK, LAST_SIZE_WEEK } from '../lib/babySize'
import { useLanguage } from '../lib/i18n/LanguageProvider'
import { colors, fonts } from '../lib/theme'

const CELL = 44
const MARKER = 118
const PUSH = (MARKER - CELL) / 2
const SETTLE_MS = 100
const COUNT = LAST_SIZE_WEEK - FIRST_SIZE_WEEK + 1
const useNativeDriver = Platform.OS !== 'web'

type Props = { week: number; onPick: (week: number) => void }

/** Weeks that slide under a fixed marker: drag or flick to run through them, tap to jump to one. */
export function WeekStrip({ week, onPick }: Props) {
  const { isRTL } = useLanguage()
  // Laid out left to right in both languages, with the weeks reversed, so scroll offsets mean the same everywhere.
  const indexOf = (w: number) => (isRTL ? LAST_SIZE_WEEK - w : w - FIRST_SIZE_WEEK)
  const weekAt = (index: number) => (isRTL ? LAST_SIZE_WEEK - index : FIRST_SIZE_WEEK + index)

  const list = useRef<ScrollView>(null)
  const start = useRef({ x: indexOf(week) * CELL, y: 0 }).current
  const x = useRef(new Animated.Value(start.x)).current
  const offset = useRef(start.x)
  const current = useRef(week)
  const mode = useRef<'still' | 'scrubbing' | 'jumping'>('still')
  const touching = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [width, setWidth] = useState(0)
  const [scrubbing, setScrubbing] = useState(false)

  function report() {
    const index = Math.min(Math.max(Math.round(offset.current / CELL), 0), COUNT - 1)
    const passing = weekAt(index)
    if (passing === current.current) return
    current.current = passing
    onPick(passing)
  }

  async function jump(to: number) {
    mode.current = 'jumping'
    current.current = to
    const still = await AccessibilityInfo.isReduceMotionEnabled().catch(() => false)
    list.current?.scrollTo({ x: indexOf(to) * CELL, animated: !still })
  }

  function settle() {
    if (touching.current) return
    if (mode.current === 'scrubbing') report()
    mode.current = 'still'
    setScrubbing(false)
    if (Math.abs(offset.current - indexOf(current.current) * CELL) > 1) jump(current.current)
  }

  function settleSoon() {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => latest.current.settle(), SETTLE_MS)
  }

  function scrolled(e: NativeSyntheticEvent<NativeScrollEvent>) {
    offset.current = e.nativeEvent.contentOffset.x
    if (mode.current === 'still' && Math.abs(offset.current - indexOf(current.current) * CELL) > 1) scrub()
    if (mode.current === 'scrubbing') report()
    settleSoon()
  }

  function scrub() {
    mode.current = 'scrubbing'
    setScrubbing(true)
  }

  function press(to: number) {
    setScrubbing(false)
    jump(to)
    onPick(to)
  }

  const latest = useRef({ settle, scrolled, press, jump })
  latest.current = { settle, scrolled, press, jump }

  useEffect(() => () => clearTimeout(timer.current), [])

  useEffect(() => {
    if (mode.current !== 'scrubbing' && week !== current.current) latest.current.jump(week)
  }, [week])

  const onScroll = useMemo(() => Animated.event<NativeScrollEvent>(
    [{ nativeEvent: { contentOffset: { x } } }],
    { useNativeDriver, listener: e => latest.current.scrolled(e) },
  ), [x])
  const onPress = useRef((to: number) => latest.current.press(to)).current

  return (
    <View style={styles.strip} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
      <View style={styles.marker} pointerEvents="none">
        <MarkerScribble shown={!scrubbing} width={MARKER} height="100%" drawKey={week} />
      </View>
      {width > 0 && (
        <Animated.ScrollView
          ref={list}
          horizontal
          {...(Platform.OS === 'web' && { dir: 'ltr' })}
          style={styles.list}
          contentContainerStyle={{ paddingHorizontal: (width - CELL) / 2 }}
          contentOffset={start}
          onLayout={() => { if (Platform.OS === 'web') list.current?.scrollTo({ x: start.x, animated: false }) }}
          showsHorizontalScrollIndicator={false}
          snapToInterval={CELL}
          decelerationRate={0.996}
          scrollEventThrottle={16}
          onScroll={onScroll}
          onScrollBeginDrag={() => { touching.current = true; scrub() }}
          onScrollEndDrag={() => { touching.current = false; settleSoon() }}
        >
          {Array.from({ length: COUNT }, (_, i) => (
            <Week key={weekAt(i)} week={weekAt(i)} index={i} x={x} selected={weekAt(i) === week} onPress={onPress} />
          ))}
        </Animated.ScrollView>
      )}
    </View>
  )
}

type WeekProps = { week: number; index: number; x: Animated.Value; selected: boolean; onPress: (week: number) => void }

const Week = memo(function Week({ week, index, x, selected, onPress }: WeekProps) {
  const { t } = useTranslation('babySize')
  const { cell, number, title } = useMemo(() => {
    const by = (steps: number[], outputRange: number[]) =>
      x.interpolate({ inputRange: steps.map(step => (index + step) * CELL), outputRange, extrapolate: 'clamp' })
    return {
      cell: { transform: [{ translateX: by([-1, 0, 1], [PUSH, 0, -PUSH]) }] },
      number: { opacity: by([-4, -3, -1, -0.4, 0.4, 1, 3, 4], [0, 0.7, 1, 0, 0, 1, 0.7, 0]) },
      title: { opacity: by([-0.5, 0, 0.5], [0, 1, 0]), transform: [{ scale: by([-0.5, 0, 0.5], [0.8, 1, 0.8]) }] },
    }
  }, [x, index])

  return (
    <Animated.View style={[styles.cell, cell]}>
      <TouchableOpacity
        style={styles.press}
        onPress={() => onPress(week)}
        // The press area is measured without the push away from the marker.
        pressRetentionOffset={{ left: PUSH + 20, right: PUSH + 20, top: 20, bottom: 20 }}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={t('week', { week })}
      >
        <Animated.View style={number}><Text style={styles.number} maxFontSizeMultiplier={1.3}>{week}</Text></Animated.View>
        <Animated.View style={[styles.title, title]} pointerEvents="none">
          <Text style={styles.titleText} numberOfLines={1} maxFontSizeMultiplier={1.3}>{t('week', { week })}</Text>
        </Animated.View>
      </TouchableOpacity>
    </Animated.View>
  )
})

const styles = StyleSheet.create({
  strip:     { height: 48 },
  marker:    { ...StyleSheet.absoluteFillObject, alignItems: 'center' },
  list:      { direction: 'ltr' },
  cell:      { width: CELL, height: 48 },
  press:     { flex: 1, alignItems: 'center', justifyContent: 'center' },
  number:    { fontFamily: fonts.headline, fontSize: 16, color: colors.textMuted },
  title:     { position: 'absolute', top: 0, bottom: 0, left: -PUSH, right: -PUSH, alignItems: 'center', justifyContent: 'center' },
  titleText: { fontFamily: fonts.headline, fontSize: 20, lineHeight: 28, color: colors.accentText },
})

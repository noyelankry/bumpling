import { useState } from 'react'
import { Animated, View, TouchableOpacity, StyleSheet, ScrollView, Platform, Share } from 'react-native'
import Svg, { Path, Text as SvgText } from 'react-native-svg'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { Text } from '../components/Text'
import { LifeSizeBaby, LifeSizeFoot } from '../components/illustrations'
import { colors, spacing, radius, fonts } from '../lib/theme'
import { useSwipe } from '../lib/useSwipe'
import { goBack } from '../lib/navigation'
import { useDirectionalIcon } from '../lib/i18n/useDirectionalIcon'
import { useLanguage } from '../lib/i18n/LanguageProvider'
import { babySize, screenScale, FIRST_FOOT_WEEK, FIRST_SIZE_WEEK, LAST_SIZE_WEEK, type BabySize } from '../lib/babySize'

const canShare = Platform.OS !== 'web' || (typeof navigator !== 'undefined' && !!navigator.share)
const MAX_RULER_MM = 80
const MIN_RULER_MM = 40

/** An average baby at true physical scale, then a footprint once the baby outgrows the screen. */
export default function BabySizeScreen() {
  const router = useRouter()
  const { t } = useTranslation('babySize')
  const { t: tCommon } = useTranslation('common')
  const { language } = useLanguage()
  const { back, forward } = useDirectionalIcon()
  const params = useLocalSearchParams<{ week?: string }>()
  const [picked, setPicked] = useState(Number(params.week) || FIRST_SIZE_WEEK)
  const [comparing, setComparing] = useState(false)
  const { pointsPerMm, exact } = screenScale()

  const size = babySize(picked)
  const { week } = size
  // Whole centimetres, just past the baby or the foot, so the words and buttons stay on screen.
  const rulerMm = Math.min(MAX_RULER_MM, Math.max(MIN_RULER_MM, Math.ceil(size.mm / 10) * 10))
  const isFoot = week >= FIRST_FOOT_WEEK
  // The first foot week has no foot before it to compare with.
  const canCompare = week > FIRST_SIZE_WEEK && week !== FIRST_FOOT_WEEK
  const length = size.mm < 10 ? t('mm', { n: size.mm }) : t('cm', { n: size.mm / 10 })
  const caption = t(isFoot ? 'foot' : 'whole', { size: length })

  function share() {
    const fact = t(isFoot ? 'shareFoot' : 'shareWhole', { week, size: length })
    // Closing the share sheet rejects on web.
    Share.share({ message: `${fact} ${size.line[language]}` }).catch(() => {})
  }

  const canStep = (by: 1 | -1) => week !== (by < 0 ? FIRST_SIZE_WEEK : LAST_SIZE_WEEK)
  const swipe = useSwipe(canStep, by => setPicked(week + by))

  const step = (by: 1 | -1) => (
    <TouchableOpacity
      style={[styles.step, !canStep(by) && styles.disabled]}
      disabled={!canStep(by)}
      onPress={() => setPicked(week + by)}
      accessibilityRole="button"
      accessibilityLabel={t(by < 0 ? 'weekEarlier' : 'weekLater')}
    >
      <Ionicons name={by < 0 ? back : forward} size={20} color={colors.textPrimary} />
    </TouchableOpacity>
  )

  return (
    <SafeAreaView style={styles.container}>
      {/* Otherwise iOS takes a backward swipe anywhere as "go back"; the edge still does. */}
      <Stack.Screen options={{ fullScreenGestureEnabled: false }} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => goBack(router, '/(tabs)')} hitSlop={8} accessibilityRole="button" accessibilityLabel={tCommon('back')}>
          <Ionicons name={back} size={26} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('title')}</Text>
        <View style={{ width: 26 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View {...swipe.panHandlers}>
          <View style={styles.weekRow}>
            {step(-1)}
            <Text style={styles.week}>{t('week', { week })}</Text>
            {step(1)}
          </View>

          <View style={[styles.stage, { height: (rulerMm + 5) * pointsPerMm }]}>
            <Ruler mm={rulerMm} pointsPerMm={pointsPerMm} />
            <Animated.View style={[styles.figure, swipe.style]} accessible accessibilityRole="image" accessibilityLabel={caption}>
              <Figure size={size} pointsPerMm={pointsPerMm} />
              {comparing && canCompare && (
                <View style={styles.lastWeek}>
                  <Figure size={babySize(week - 1)} pointsPerMm={pointsPerMm} outline />
                </View>
              )}
            </Animated.View>
          </View>

          <View style={styles.words} accessibilityLiveRegion="polite">
            <Text style={styles.line}>{size.line[language]}</Text>
            <Text style={styles.caption}>{caption}</Text>
            {size.headToToeCm && <Text style={styles.caption}>{t('headToToe', { cm: size.headToToeCm })}</Text>}
            <Text style={styles.caption}>{t('note')}</Text>
          </View>
        </View>

        <View style={styles.buttons}>
          {canCompare && (
            <TouchableOpacity style={[styles.button, comparing && styles.buttonOn]} activeOpacity={0.8} onPress={() => setComparing(!comparing)} accessibilityRole="button" accessibilityState={{ selected: comparing }}>
              <Text style={[styles.buttonText, comparing && styles.buttonTextOn]}>{t('compare')}</Text>
            </TouchableOpacity>
          )}
          {canShare && (
            <TouchableOpacity style={styles.button} activeOpacity={0.8} onPress={share} accessibilityRole="button">
              <Text style={styles.buttonText}>{t('share')}</Text>
            </TouchableOpacity>
          )}
        </View>

        {!exact && <Text style={styles.note}>{t('approx')}</Text>}
      </ScrollView>
    </SafeAreaView>
  )
}

function Figure({ size, pointsPerMm, outline }: { size: BabySize; pointsPerMm: number; outline?: boolean }) {
  const height = size.mm * pointsPerMm
  return size.week >= FIRST_FOOT_WEEK
    ? <LifeSizeFoot height={height} outline={outline} />
    : <LifeSizeBaby height={height} outline={outline} early={size.week < 8} />
}

function Ruler({ mm: length, pointsPerMm }: { mm: number; pointsPerMm: number }) {
  const { isRTL } = useLanguage()
  const height = length * pointsPerMm + 12
  const y = (mm: number) => height - 1 - mm * pointsPerMm
  const ticks = Array.from({ length: length / 5 + 1 }, (_, i) => i * 5)
  return (
    <Svg width={32} height={height}>
      {ticks.map(mm => <Path key={mm} d={`M${isRTL ? 32 : 0} ${y(mm)}h${(isRTL ? -1 : 1) * (mm % 10 ? 8 : 16)}`} stroke={colors.neutralChipDeep} strokeWidth={1.5} />)}
      {ticks.filter(mm => mm && mm % 10 === 0).map(mm => (
        <SvgText key={mm} x={isRTL ? 7 : 25} y={y(mm) + 4.5} textAnchor="middle" fontSize={13} fill={colors.textSecondary}>{mm / 10}</SvgText>
      ))}
    </Svg>
  )
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: colors.background },
  header:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  headerTitle: { fontFamily: fonts.headline, fontSize: 17, color: colors.textPrimary },
  scroll:      { paddingHorizontal: spacing.sm, paddingBottom: spacing.md },

  weekRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  week:    { minWidth: 110, fontFamily: fonts.headline, fontSize: 20, lineHeight: 28, color: colors.textPrimary, textAlign: 'center' },
  step:    { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.peach },
  disabled: { opacity: 0.4 },

  stage:    { flexDirection: 'row', alignItems: 'flex-end' },
  figure:   { flex: 1, alignItems: 'center' },
  lastWeek: { position: 'absolute', bottom: 0, left: 0, right: 0, alignItems: 'center' },

  words:   { marginTop: spacing.sm, padding: 16, gap: 4, borderRadius: radius.xl, backgroundColor: colors.lavender },
  line:    { fontFamily: fonts.headline, fontSize: 17, lineHeight: 24, color: colors.textPrimary, textAlign: 'center' },
  caption: { fontSize: 14, lineHeight: 20, color: colors.textPrimary, textAlign: 'center' },

  buttons:      { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.sm },
  button:       { flex: 1, minHeight: 48, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.peach },
  buttonOn:     { backgroundColor: colors.textPrimary },
  buttonText:   { fontSize: 14, fontWeight: '700', color: colors.textPrimary, textAlign: 'center' },
  buttonTextOn: { color: '#fff' },

  note: { fontSize: 12, lineHeight: 17, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.sm },
})

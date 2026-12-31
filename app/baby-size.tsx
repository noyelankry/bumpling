import { useRef, useState } from 'react'
import { Animated, View, TouchableOpacity, StyleSheet, ScrollView, Platform, Share } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { Text } from '../components/Text'
import { Segments } from '../components/Settings'
import { BabyScene, FootIcon, RealSize, ScaleIcon } from '../components/sizeArt'
import { SizeComparison } from '../components/SizeComparison'
import { SizeShareCard } from '../components/SizeShareCard'
import { WeekStrip } from '../components/WeekStrip'
import { colors, spacing, radius, fonts } from '../lib/theme'
import { useSwipe } from '../lib/useSwipe'
import { showAlert } from '../lib/alert'
import { goBack } from '../lib/navigation'
import { shareView } from '../lib/shareView'
import { babyGrams, FIRST_WEIGHT_WEEK } from '../lib/fruit'
import { useDirectionalIcon } from '../lib/i18n/useDirectionalIcon'
import { useLanguage } from '../lib/i18n/LanguageProvider'
import { babySize, screenScale, FIRST_FOOT_WEEK, FIRST_SIZE_WEEK, LAST_SIZE_WEEK } from '../lib/babySize'

const canShare = Platform.OS !== 'web' || (typeof navigator !== 'undefined' && !!navigator.share)
const PLAYING_CARD_EXTRA_MM = 5
const isSizeWeek = (week: number) => week >= FIRST_SIZE_WEEK && week <= LAST_SIZE_WEEK

/** An average baby, drawn, and at true physical size: the whole baby at first, then its foot once the baby outgrows the screen. */
export default function BabySizeScreen() {
  const router = useRouter()
  const { t } = useTranslation('babySize')
  const { t: tCommon } = useTranslation('common')
  const { language } = useLanguage()
  const { back } = useDirectionalIcon()
  const params = useLocalSearchParams<{ week?: string }>()
  const [picked, setPicked] = useState(Number(params.week) || FIRST_SIZE_WEEK)
  const [view, setView] = useState<'drawing' | 'real'>('drawing')
  const [width, setWidth] = useState(0)
  const [sharing, setSharing] = useState(false)
  const card = useRef<View>(null)
  const { pointsPerMm, exact } = screenScale()

  const size = babySize(picked)
  const { week, mm, headToToeCm } = size
  const isFoot = week >= FIRST_FOOT_WEEK
  const length = mm < 10 ? t('mm', { n: mm }) : t('cm', { n: mm / 10 })
  const caption = t(isFoot ? 'foot' : 'whole', { size: length })
  const grams = babyGrams(week)
  const weight = grams < 1000 ? t('g', { n: Math.round(grams / 10) * 10 }) : t('kg', { n: (grams / 1000).toFixed(1) })
  // Always tall enough for the last week, so nothing moves between weeks. Its playing card reaches above the foot.
  const headroom = PLAYING_CARD_EXTRA_MM * pointsPerMm
  const stageHeight = babySize(LAST_SIZE_WEEK).mm * pointsPerMm + 8 + headroom

  async function share() {
    if (Platform.OS !== 'web') return setSharing(true)
    const fact = t(isFoot ? 'shareFoot' : 'shareWhole', { week, size: length })
    // Closing the share sheet rejects on web.
    Share.share({ message: `${fact} ${size.line[language]}` }).catch(() => {})
  }

  async function shareCard() {
    try {
      await shareView(card, `tiny-fist-bump-week-${week}`)
    } catch {
      showAlert(t('shareFailed'))
    }
    setSharing(false)
  }

  const swipe = useSwipe(by => isSizeWeek(week + by), by => setPicked(week + by))

  return (
    <SafeAreaView style={styles.container}>
      {/* Otherwise iOS takes a backward swipe anywhere as "go back"; the edge still does. */}
      <Stack.Screen options={{ fullScreenGestureEnabled: false }} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => goBack(router, '/(tabs)')} hitSlop={8} accessibilityRole="button" accessibilityLabel={tCommon('back')}>
          <Ionicons name={back} size={26} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} accessibilityRole="header">{t('title')}</Text>
        {canShare ? (
          <TouchableOpacity style={styles.share} onPress={share} disabled={sharing} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('share')}>
            <Ionicons name="share-outline" size={23} color={colors.textPrimary} />
          </TouchableOpacity>
        ) : <View style={styles.share} />}
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <WeekStrip key={language} week={week} onPick={setPicked} />
        <View style={styles.views}>
          <Segments value={view} options={[['drawing', t('illustration')], ['real', t('realSize')]]} onChange={setView} />
        </View>

        <View {...swipe.panHandlers} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
          {view === 'drawing' ? (
            <>
              <Animated.View style={[styles.drawing, swipe.style]}><BabyScene week={week} /></Animated.View>
              <View accessible accessibilityLiveRegion="polite">
                <View style={styles.length}>
                  <Text style={styles.lengthNumber}>{headToToeCm ?? (mm < 10 ? mm : mm / 10)}</Text>
                  <Text style={styles.lengthUnit}>{t(headToToeCm || mm >= 10 ? 'unitCm' : 'unitMm')}</Text>
                </View>
                <Text style={styles.lengthLabel}>{t(headToToeCm ? 'headToToe' : 'headToBottom')}</Text>
              </View>
              {week >= FIRST_WEIGHT_WEEK && (
                <View style={styles.facts}>
                  <Fact icon={<ScaleIcon size={24} />} tint={colors.lavender} value={weight} label={t('weight')} />
                  <Fact icon={<FootIcon size={30} />} tint={colors.peach} value={length} label={t('footTitle')} />
                </View>
              )}
              <View style={styles.below}><SizeComparison size={size} /></View>
            </>
          ) : (
            <>
              <View style={styles.above}><SizeComparison size={size} /></View>
              <Animated.View style={[{ height: stageHeight, marginTop: -headroom }, swipe.style]} accessible accessibilityRole="image" accessibilityLabel={caption}>
                {width > 0 && <RealSize week={week} mm={mm} foot={isFoot} pointsPerMm={pointsPerMm} width={width} height={stageHeight} headroom={headroom} label={length} />}
              </Animated.View>
            </>
          )}
        </View>

        <Text style={styles.note}>{t('note')}{view === 'real' && !exact ? ` ${t('approx')}` : ''}</Text>
      </ScrollView>
      {sharing && <SizeShareCard ref={card} size={size} view={view} label={length} onReady={shareCard} />}
    </SafeAreaView>
  )
}

function Fact({ icon, tint, value, label }: { icon: React.ReactNode; tint: string; value: string; label: string }) {
  return (
    <View style={styles.fact} accessible>
      <View style={[styles.factIcon, { backgroundColor: tint }]}>{icon}</View>
      <View style={styles.factWords}>
        <Text style={styles.factValue}>{value}</Text>
        <Text style={styles.factLabel}>{label}</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: colors.background },
  header:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  headerTitle: { fontFamily: fonts.headline, fontSize: 17, color: colors.textPrimary },
  share:       { width: 26, alignItems: 'center' },
  scroll:      { flexGrow: 1, paddingBottom: spacing.xs },

  views:         { alignItems: 'center', marginTop: spacing.xs },

  drawing:      { alignItems: 'center', marginTop: spacing.sm },
  length:       { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 7 },
  lengthNumber: { fontFamily: fonts.headlineBold, fontSize: 54, lineHeight: 64, color: colors.textPrimary },
  lengthUnit:   { fontFamily: fonts.headline, fontSize: 23, color: colors.primaryDark },
  lengthLabel:  { fontSize: 14, lineHeight: 20, color: colors.textMuted, textAlign: 'center' },

  facts:     { flexDirection: 'row', gap: 10, marginTop: 16, paddingHorizontal: 20 },
  fact:      { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 70, padding: 10, backgroundColor: colors.card, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 10, shadowOffset: { width: 0, height: 3 } },
  factIcon:  { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  factWords: { flex: 1 },
  factValue: { fontFamily: fonts.headline, fontSize: 16, lineHeight: 22, color: colors.textPrimary },
  factLabel: { fontSize: 12, lineHeight: 17, color: colors.textMuted },

  above:         { minHeight: 82, paddingTop: 14, paddingHorizontal: 20 },
  below:         { minHeight: 90, paddingTop: 18, paddingHorizontal: 20 },

  note: { fontSize: 12.5, lineHeight: 18, color: colors.textMuted, textAlign: 'center', marginTop: 'auto', paddingTop: spacing.sm, paddingHorizontal: 20 },
})

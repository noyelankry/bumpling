import { useEffect, type Ref } from 'react'
import { StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { BabyMark } from './illustrations'
import { MarkerScribble } from './PenIcon'
import { BabyScene, fittingScale, RealSize } from './sizeArt'
import { SizeComparison } from './SizeComparison'
import { Text } from './Text'
import { FIRST_FOOT_WEEK, type BabySize } from '../lib/babySize'
import { colors, fonts, spacing } from '../lib/theme'

const WIDTH = 360
const STAGE = 310

/** The picture that gets shared. Drawn off the screen; `onReady` once it can be photographed. */
export function SizeShareCard({ ref, size, view, label, onReady }: {
  ref: Ref<View>
  size: BabySize
  view: 'drawing' | 'real'
  label: string
  onReady: () => void
}) {
  const { t } = useTranslation('babySize')
  const { week, mm, headToToeCm } = size
  const foot = week >= FIRST_FOOT_WEEK

  useEffect(() => {
    // Long enough for the drawings to be painted.
    const timer = setTimeout(onReady, 150)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <View style={styles.offscreen} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View ref={ref} style={styles.card} collapsable={false}>
        <View style={styles.week}>
          <View style={StyleSheet.absoluteFill}><MarkerScribble shown width="100%" height="100%" /></View>
          <Text style={styles.weekText}>{t('week', { week })}</Text>
        </View>
        {view === 'drawing' ? (
          <>
            <BabyScene week={week} width={290} />
            <Text style={styles.length}>{headToToeCm ? t('cm', { n: headToToeCm }) : label}</Text>
            <Text style={styles.lengthLabel}>{t(headToToeCm ? 'headToToe' : 'headToBottom')}</Text>
          </>
        ) : (
          <RealSize week={week} mm={mm} foot={foot} pointsPerMm={fittingScale(week, mm, foot, WIDTH, STAGE - 90)} width={WIDTH} height={STAGE} label={label} />
        )}
        <View style={styles.comparison}><SizeComparison size={size} /></View>
        <View style={styles.brand}>
          <BabyMark size={26} />
          <Text style={styles.brandText}>Tiny Fist Bump</Text>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  offscreen:   { position: 'absolute', top: -3000, left: 0, width: WIDTH },
  card:        { width: WIDTH, paddingTop: 22, paddingBottom: 18, alignItems: 'center', backgroundColor: colors.background },
  week:        { minWidth: 124, minHeight: 50, paddingHorizontal: spacing.xs, marginBottom: spacing.xs, alignItems: 'center', justifyContent: 'center' },
  weekText:    { fontFamily: fonts.headline, fontSize: 21, lineHeight: 29, color: colors.accentText },
  length:      { fontFamily: fonts.headlineBold, fontSize: 40, lineHeight: 52, color: colors.textPrimary, textAlign: 'center' },
  lengthLabel: { fontSize: 14, lineHeight: 20, color: colors.textMuted, textAlign: 'center' },
  comparison:  { alignSelf: 'stretch', marginTop: 18, paddingHorizontal: 20 },
  brand:       { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 20 },
  brandText:   { fontSize: 15, fontWeight: '700', color: colors.textPrimary },
})

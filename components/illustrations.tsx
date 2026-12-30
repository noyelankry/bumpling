import { useLanguage } from '../lib/i18n/LanguageProvider'
import Svg, { Circle, Path, Ellipse, G, Rect } from 'react-native-svg'
import { colors } from '../lib/theme'

export function BabyMark({ size = 36 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Path
        d="M20 4c7 0 12 6 12 14 0 9-6 18-12 18S8 27 8 18C8 10 13 4 20 4Z"
        fill={colors.peach}
      />
      <Circle cx={14.5} cy={17} r={1.6} fill={colors.textPrimary} />
      <Circle cx={22} cy={16} r={1.6} fill={colors.textPrimary} />
      <Path
        d="M15 22c1.6 1.8 6 1.8 7.5 0"
        stroke={colors.textPrimary}
        strokeWidth={1.4}
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d="M18.5 3c.5-1.4 2-2.2 3.3-1.6"
        stroke={colors.primary}
        strokeWidth={1.2}
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  )
}

/** The line from the app icon. */
export function BumplingLine({ size = 84 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="150 130 760 800">
      <Path
        d="M668 878C676 812 652 772 590 768L330 768A146 146 0 0 1 206 520A140 140 0 0 1 330 304A150 150 0 0 1 590 224A146 146 0 0 1 806 366C900 440 880 640 740 640L560 640C470 640 404 612 380 560"
        stroke={colors.primary}
        strokeWidth={58}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <Circle cx={520} cy={470} r={90} fill={colors.primary} />
    </Svg>
  )
}

export function FetusIllustration({ size = 200 }: { size?: number }) {
  return (
    <Svg width={size} height={size * 1.15} viewBox="0 0 200 230">
      <Ellipse cx={100} cy={115} rx={92} ry={108} fill={colors.peach} opacity={0.55} />
      <Ellipse cx={100} cy={115} rx={70} ry={86} fill={colors.peach} opacity={0.6} />

      <G>
        <Circle cx={112} cy={78} r={30} fill={colors.peachDeep} />
        <Path
          d="M70 100c-6 22-2 46 18 62 22 18 54 20 66 4 10-13 6-30-6-36-9-4-14 2-22-4-10-7-8-20-18-28-14-11-30-10-38 2Z"
          fill={colors.peachDeep}
        />
        <Ellipse cx={64} cy={150} rx={12} ry={9} fill={colors.peachDeep} />
        <Ellipse cx={150} cy={160} rx={11} ry={16} fill={colors.peachDeep} />
        <Circle cx={101} cy={73} r={2.2} fill={colors.textPrimary} opacity={0.55} />
        <Path
          d="M96 86c2.5 2 6 2 8.5 0"
          stroke={colors.textPrimary}
          strokeOpacity={0.4}
          strokeWidth={1.4}
          strokeLinecap="round"
          fill="none"
        />
      </G>

      <Path
        d="M150 90c3-4 8-4 10 0 2 4-1 8-10 13-9-5-12-9-10-13 2-4 7-4 10 0Z"
        fill={colors.lavenderDeep}
        opacity={0.85}
      />

      <Circle cx={40} cy={60} r={3} fill={colors.peachDeep} opacity={0.5} />
      <Circle cx={160} cy={190} r={4} fill={colors.peachDeep} opacity={0.5} />
      <Circle cx={168} cy={70} r={2.5} fill={colors.peachDeep} opacity={0.5} />
    </Svg>
  )
}

export function BellyMark({ size = 22, color = colors.primary }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M9 2c-.6 1.4-1.6 2-2.6 2.4C4 5.3 3 7.3 3 10c0 5 3 9 3 12"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d="M9 6c5 0 8.5 3.6 8.5 9s-4 8-4 7"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d="M13 12.2c1-1.4 3-1.4 3.6 0 .6 1.4-.6 2.6-3.6 4-3-1.4-4.2-2.6-3.6-4 .6-1.4 2.6-1.4 3.6 0Z"
        fill={color}
      />
    </Svg>
  )
}

/** The same torso side-on at three stages, growing in reading direction. */
export function BumpGrowth({ width }: { width: number }) {
  const { isRTL } = useLanguage()
  return (
    <Svg width={width} height={width * 0.5} viewBox="0 0 240 120" style={isRTL && { transform: [{ scaleX: -1 }] }}>
      {[4, 16, 30].map((bump, i) => {
        const x = i * 82
        return (
          <G key={bump}>
            <Rect x={x} y={0} width={76} height={120} rx={16} fill={['#F3EAD8', '#EAE3F5', '#F3B7A4'][i]} />
            <Path
              d={`M${x + 22} 120 C${x + 18} 96 ${x + 26} 84 ${x + 23} 66 C${x + 20} 48 ${x + 18} 34 ${x + 24} 20 L${x + 40} 20 C${x + 39} 28 ${x + 46} 34 ${x + 46} 42 C${x + 46} 48 ${x + 42} 50 ${x + 42} 54 C${x + 42 + bump} 60 ${x + 42 + bump} 88 ${x + 44} 96 C${x + 46} 104 ${x + 46} 112 ${x + 46} 120 Z`}
              fill={['#F2CDB4', '#E8927C', '#DD7C63'][i]}
            />
          </G>
        )
      })}
    </Svg>
  )
}

type SizedProps = { height: number; outline?: boolean }

const outlineProps = (unitsPerPoint: number) => ({
  fill: 'none',
  stroke: '#7D64AB',
  strokeWidth: 2 * unitsPerPoint,
  strokeDasharray: [6 * unitsPerPoint, 5 * unitsPerPoint],
})

/** The whole baby, exactly `height` tall from crown to rump. */
export function LifeSizeBaby({ height, outline, early }: SizedProps & { early?: boolean }) {
  const paint = outline ? outlineProps(100 / height) : { fill: '#EFBFA0' }
  return (
    <Svg width={height} height={height} viewBox="0 0 100 100">
      {early ? (
        <Path d="M42 1C74-2 86 26 70 44C58 58 66 66 60 82C54 99 30 104 24 92C20 82 34 80 32 66C30 52 16 48 16 28C16 12 26 2 42 1Z" {...paint} />
      ) : (
        <>
          <Path d="M27 42C6 62 10 99 46 99C68 99 76 84 70 68C66 58 64 52 62 44Z" {...paint} />
          <Circle cx={46} cy={28} r={27} {...paint} />
        </>
      )}
      {!outline && early && <Circle cx={58} cy={22} r={4} fill={colors.textPrimary} />}
      {!outline && !early && (
        <G fill="none" strokeLinecap="round" strokeLinejoin="round">
          <Path d="M44 84L75 69L71 89L82 91" stroke="#E5A985" strokeWidth={13} />
          <Path d="M42 58L60 66L68 53" stroke="#E5A985" strokeWidth={9} />
          <Path d="M54 29q4 3.5 8 0M59 41q4 2.5 7-1" stroke={colors.textPrimary} strokeWidth={1.8} />
          <Path d="M37 30q-6-5-6 2t6 4" stroke="#D99872" strokeWidth={2} />
          <Circle cx={55} cy={37} r={4} fill={colors.primary} opacity={0.5} />
        </G>
      )}
    </Svg>
  )
}

/** A footprint, exactly `height` long from heel to big toe. */
export function LifeSizeFoot({ height, outline }: SizedProps) {
  const paint = outline ? outlineProps(94 / height) : { fill: colors.primary }
  return (
    <Svg width={(height * 55) / 94} height={height} viewBox="5 4 55 94">
      <Path d="M20 31C10 35 9 48 16 58C21 66 18 74 19 84C20 95 28 99 34 98C43 97 46 88 45 78C44 66 52 58 53 44C54 33 44 27 34 27C28 27 24 29 20 31Z" {...paint} />
      <Ellipse cx={17} cy={15} rx={7.5} ry={11} {...paint} />
      <Circle cx={31} cy={15} r={5.6} {...paint} />
      <Circle cx={41} cy={17} r={4.9} {...paint} />
      <Circle cx={49} cy={22} r={4.3} {...paint} />
      <Circle cx={55} cy={29} r={3.7} {...paint} />
    </Svg>
  )
}

/** A line that loops into a heart and runs off the edge of the screen. */
export function HeartLine({ width = 120 }: { width?: number }) {
  const { isRTL } = useLanguage()
  return (
    <Svg width={width} height={width * 0.42} viewBox="0 0 120 50" style={isRTL && { transform: [{ scaleX: -1 }] }}>
      <Path
        d="M2 46C22 44 36 26 37 14C38 4 27 3 23 14C19 3 6 5 8 17C10 29 24 38 40 40C66 43 82 20 120 21"
        stroke={colors.primaryDark}
        strokeWidth={1.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={0.75}
        fill="none"
      />
    </Svg>
  )
}

/** A loose pen loop that runs off the edge of the screen. */
export function LoopLine({ width = 120 }: { width?: number }) {
  const { isRTL } = useLanguage()
  return (
    <Svg width={width} height={width * 0.34} viewBox="0 0 120 41" style={isRTL && { transform: [{ scaleX: -1 }] }}>
      <Path
        d="M2 37C11 25 22 25 34 28C48 31 65 28 67 14C67 5 57 2 53 11C49 21 53 31 66 33C83 35 97 17 120 13"
        stroke={colors.primaryDark}
        strokeWidth={1.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={0.75}
        fill="none"
      />
    </Svg>
  )
}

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
export function IconLine({ size = 84 }: { size?: number }) {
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

/** The welcome page: fills its box, and the big arm always reaches the edge. */
export function FistBumpIllustration() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 390 440">
      <G transform="translate(34 60) scale(1.38)">
        <Ellipse cx={100} cy={115} rx={112} ry={118} fill={colors.peachDeep} opacity={0.28} />
        <G fill={colors.peachDeep}>
          <Circle cx={112} cy={78} r={30} />
          <Path d="M70 100c-6 22-2 46 18 62 22 18 54 20 66 4 10-13 6-30-6-36-9-4-14 2-22-4-10-7-8-20-18-28-14-11-30-10-38 2Z" />
          <Ellipse cx={64} cy={150} rx={12} ry={9} />
          <Ellipse cx={150} cy={160} rx={11} ry={16} />
          <Circle cx={40} cy={60} r={3} />
        </G>
        <Circle cx={124} cy={74} r={2.5} fill={colors.textPrimary} opacity={0.65} />
        <Path d="M117 86c2.5 2.4 6.5 2.4 9 0" stroke={colors.textPrimary} strokeOpacity={0.55} strokeWidth={1.7} strokeLinecap="round" fill="none" />

        <Path d="M106 118L156 107" stroke="#EDBE9F" strokeWidth={13} strokeLinecap="round" />
        <G transform="rotate(-12 161 106)">
          <Rect x={150} y={95} width={22} height={22} rx={9.5} fill="#EDBE9F" />
          <Path d="M166 101.5H171M166 106H171.5M166 110.5H171" stroke="#C98F6C" strokeWidth={1.5} strokeLinecap="round" />
        </G>

        <G transform="rotate(-12 196 99)">
          <Path d="M212 99H900" stroke={colors.primary} strokeWidth={30} strokeLinecap="round" />
          <Rect x={174} y={77} width={46} height={44} rx={17} fill={colors.primary} />
          <Path d="M175.5 88H187M174.5 99H187M175.5 110H187" stroke="#C9664C" strokeWidth={2.4} strokeLinecap="round" />
        </G>
        <Path d="M168 82L165 70M157 85L149 76M179 77L183 66" stroke={colors.lavenderDeep} strokeWidth={4.5} strokeLinecap="round" />
      </G>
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

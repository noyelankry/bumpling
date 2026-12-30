import { StyleSheet, View } from 'react-native'
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg'
import { Text } from './Text'
import { thingOfWeek } from './sizeObjects'
import { colors, radius } from '../lib/theme'

const PEN = '#C9694F'
const pen = { fill: 'none', stroke: PEN, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

// The curled-up baby. Its box: x 315 to 632, y 296 to 662.
const BABY = { x: 315, y: 296, width: 317, height: 366 }
const BABY_SHAPE = 'M346 462C346 446 330 438 321 416C303 366 320 318 368 301C420 284 478 304 496 350C507 382 501 404 492 422C487 433 488 439 493 445C510 440 528 460 514 492C522 484 532 484 546 477C568 462 596 466 610 494C624 522 630 552 631 580C630 602 604 606 594 588L583 596C566 640 516 668 456 661C390 652 338 594 331 534C328 506 333 482 346 462Z'
const BABY_LINES = [
  'M346 462C346 446 330 438 321 416C303 366 320 318 368 301C420 284 478 304 496 350C507 382 501 404 492 422C487 433 488 439 493 445C496 450 491 454 485 454C488 459 485 463 480 464C482 469 479 473 474 474',
  'M346 462C333 482 328 506 331 534C338 594 390 652 456 661C516 668 566 640 583 596',
  'M392 464C420 460 438 480 460 498C468 486 476 476 484 468C484 450 502 442 515 452C528 463 523 480 514 492C504 516 492 542 468 552C440 561 414 544 391 524',
  'M485 583C486 548 512 500 546 477C568 462 596 466 610 494C624 522 630 552 631 580C630 602 604 606 594 588C586 574 584 552 584 527',
  'M387 404C376 390 358 396 358 416C358 432 368 439 379 435',
  'M450 424C455 431 462 432 467 428',
].join('')

const FOOT = { x: 5, y: 3, width: 38.4, height: 94.1 }
const SOLE = 'M12 25.5C7 31 5 40 7.5 50C10 59 14 64 13 73C12 82 10.5 88 14 93C17 98 26.5 98.5 30 94C34 89 32.5 82 32.5 75C32.5 66 37 58 38.5 48C40 38 38 31 33.5 26C28 21.3 17 20.8 12 25.5Z'
const TOES = [[12, 11.3, 6.3, 8.3, -8], [22.4, 13.2, 3.9, 4.8, 0], [30, 15.6, 3.5, 4.3, 10], [36.2, 20.2, 3.1, 3.8, 18], [40.6, 26.2, 2.7, 3.3, 24]]

function Foot({ scale, line, fill = colors.peachDeep }: { scale: number; line: number; fill?: string }) {
  const paint = { ...pen, fill, strokeWidth: line / scale }
  return (
    <>
      <Path d={SOLE} {...paint} />
      {TOES.map(([x, y, rx, ry, turn]) => <Ellipse key={x} cx={x} cy={y} rx={rx} ry={ry} transform={`rotate(${turn} ${x} ${y})`} {...paint} />)}
    </>
  )
}

function Baby({ scale, line }: { scale: number; line: number }) {
  return (
    <>
      <Path d={BABY_SHAPE} fill={colors.peachDeep} />
      <Path d={BABY_LINES} {...pen} strokeWidth={line / scale} />
    </>
  )
}

export function FootIcon({ size }: { size: number }) {
  return <Svg width={size / 2} height={size} viewBox="2 0 44 100"><Foot scale={size / 100} line={1.4} fill="none" /></Svg>
}

export function ScaleIcon({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 36 36">
      <Path
        d="M8 3.4C15 2.6 22 2.7 28.4 3.5C32 4 33 6 33.2 9C33.6 15 33.5 21 33 27C32.6 31 30.6 32.7 27 33C21 33.5 15 33.4 9 32.9C5 32.5 3.4 30.6 3.1 27C2.6 21 2.7 15 3 9C3.3 5.6 5 3.8 8 3.4ZM18 8C13.4 7.8 10.6 9.4 10.7 11.6C10.9 13.8 13.8 15.2 18.2 15.1C22.6 15 25.4 13.5 25.3 11.4C25.2 9.3 22.4 8 18 8ZM18.4 14.6L20.6 10.8"
        {...pen}
        stroke="#8F78BD"
        strokeWidth={2.1}
      />
    </Svg>
  )
}

/** The baby in its double oval, a little bigger every week. Not to scale. */
export function BabyScene({ week, width = 320 }: { week: number; width?: number }) {
  const scale = 0.34 + (0.22 * week) / 40
  return (
    <Svg width={width} height={width * 0.9} viewBox="35 2 320 288">
      <Ellipse cx={195} cy={146} rx={148} ry={142} fill={colors.peach} opacity={0.6} />
      <Ellipse cx={195} cy={148} rx={116} ry={114} fill={colors.peachDeep} opacity={0.4} />
      {[[76, 62, 4], [318, 84, 5], [92, 246, 5.5], [296, 252, 4]].map(([x, y, r]) => <Circle key={x} cx={x} cy={y} r={r} fill={colors.peachDeep} />)}
      <Path d="M312 146C303 139 297 133 297 126C297 119 306 116 312 124C318 116 327 119 327 126C327 133 321 139 312 146Z" fill={colors.lavenderDeep} />
      <G transform={`translate(${197 - 470 * scale} ${148 - 481 * scale}) scale(${scale})`}><Baby scale={scale} line={1.9} /></G>
    </Svg>
  )
}

const EDGE = 8

/** The scale at which both the subject and its thing fit a box, for pictures of them. */
export function fittingScale(week: number, mm: number, foot: boolean, width: number, height: number): number {
  const thing = thingOfWeek(week)
  const drawing = foot ? FOOT : BABY
  // A strip of film may run off the edge.
  const across = (mm * drawing.width) / drawing.height + Math.min(thing.width, 92)
  return Math.min((width - 2 * EDGE - 42) / across, height / Math.max(mm, thing.height))
}

/** The baby or its foot at true physical size, beside the thing it is compared with at the same scale. */
export function RealSize({ week, mm, foot, pointsPerMm, width, height, headroom = 0, label }: {
  week: number
  mm: number
  foot: boolean
  pointsPerMm: number
  width: number
  height: number
  /** Space at the top that only the thing may reach into. */
  headroom?: number
  label: string
}) {
  const thing = thingOfWeek(week)
  const drawing = foot ? FOOT : BABY
  const h = mm * pointsPerMm
  const scale = h / drawing.height
  const w = drawing.width * scale
  const line = h < 60 ? 1.2 : 1.9
  const middle = headroom + (height - headroom) / 2
  const top = middle - h / 2
  const bottom = top + h
  const small = h < 80
  const arrowGap = 14
  // Centred together when both fit; otherwise the thing runs off the edge.
  const thingGap = 28
  const thingWidth = thing.width * pointsPerMm
  const spare = width - (w + arrowGap + thingGap + thingWidth)
  // The arrow's label needs room before the edge.
  const x = Math.min(Math.max(EDGE, spare / 2), width - 38 - arrowGap - w)
  const arrow = x + w + arrowGap
  // With no room beside it, the thing sits behind.
  const thingX = width - arrow < 60 ? x + (w - thingWidth) / 2 : arrow + thingGap
  const tip = small ? 3 : 6

  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height}>
        <Ellipse cx={x + w / 2} cy={middle} rx={w / 2 + 34} ry={Math.min(height - middle, h / 2 + 34)} fill={colors.peach} opacity={0.6} />
        <G transform={`translate(${thing.flip ? thingX + thingWidth : thingX} ${bottom - thing.height * pointsPerMm}) scale(${thing.flip ? -pointsPerMm : pointsPerMm} ${pointsPerMm})`}>
          {!!thing.shape && <Path d={thing.shape} fill={colors.card} stroke="#8F78BD" strokeWidth={(small ? 1.1 : 1.6) / pointsPerMm} strokeLinejoin="round" />}
          {!!thing.lines && <Path d={thing.lines} fill="none" stroke="#8F78BD" strokeWidth={(small ? 1 : 1.5) / pointsPerMm} strokeLinecap="round" strokeLinejoin="round" />}
        </G>
        <G transform={`translate(${x - drawing.x * scale} ${top - drawing.y * scale}) scale(${scale})`}>
          {foot ? <Foot scale={scale} line={line} /> : <Baby scale={scale} line={line} />}
        </G>
        <Path d={`M${x + w * 0.4} ${top}H${arrow + 8}M${x + w * 0.4} ${bottom}H${arrow + 8}`} stroke={colors.neutralChipDeep} strokeWidth={1.3} strokeDasharray={[4, 4]} />
        <Path
          d={`M${arrow} ${top + 3}V${bottom - 3}M${arrow - tip} ${top + 3 + tip}L${arrow} ${top + 3}L${arrow + tip} ${top + 3 + tip}M${arrow - tip} ${bottom - 3 - tip}L${arrow} ${bottom - 3}L${arrow + tip} ${bottom - 3 - tip}`}
          fill="none"
          stroke={colors.textMuted}
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
      {/* Moved with transforms, which stay put in right-to-left layouts. */}
      <View style={[styles.labelLine, { transform: [{ translateX: arrow - width / 2 }, { translateY: h < 170 ? bottom + 10 : middle - 15 }] }]}>
        <View style={styles.label}><Text style={styles.labelText}>{label}</Text></View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  labelLine: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center' },
  label:     { minWidth: 64, minHeight: 30, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  labelText: { fontSize: 14.5, fontWeight: '600', color: colors.textPrimary },
})

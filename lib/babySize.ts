// Average size per week and how to draw it at true physical size on this screen.
import { Dimensions, Platform } from 'react-native'
import * as Device from 'expo-device'
import { FIRST_SIZE_WEEK, LAST_SIZE_WEEK } from './babySizeWeeks'
import content from './content/babySizes.json'

export type BabySize = {
  week: number
  /** Crown to rump before FIRST_FOOT_WEEK, foot length from then on. */
  mm: number
  headToToeCm?: number
  /** What it compares with, then the joke. */
  line: { en: string; he: string }
  /** The compared object, as written in `line`. */
  thing: { en: string; he: string }
}

const weeks = content.weeks as BabySize[]

export { FIRST_SIZE_WEEK, LAST_SIZE_WEEK }
export const FIRST_FOOT_WEEK = 14

export function babySize(week: number): BabySize {
  return weeks[Math.min(Math.max(week, FIRST_SIZE_WEEK), LAST_SIZE_WEEK) - FIRST_SIZE_WEEK]
}

// [screen width in pixels, pixels per inch, models]
const PHONES: [number, number, string][] = [
  [640, 326, '8,4'],
  [750, 326, '8,1 9,1 9,3 10,1 10,4 12,8 14,6'],
  [1080, 401, '8,2 9,2 9,4 10,2 10,5'],
  [828, 326, '11,8 12,1'],
  [1125, 458, '10,3 10,6 11,2 12,3'],
  [1242, 458, '11,4 11,6 12,5'],
  [1080, 476, '13,1 14,4'],
  [1170, 460, '13,2 13,3 14,2 14,5 14,7 17,5 18,5'],
  [1284, 458, '13,4 14,3 14,8'],
  [1179, 460, '15,2 15,4 16,1 17,3'],
  [1290, 460, '15,3 15,5 16,2 17,4'],
  [1206, 460, '17,1 18,1 18,3'],
  [1260, 460, '18,4'],
  [1320, 460, '17,2 18,2'],
  [1080, 411, 'Pixel6'],
]

const TYPICAL_POINTS_PER_MM = 460 / 3 / 25.4

/** Layout points per real millimetre. Measured from the screen's width, so Display Zoom and Android's display size are accounted for. */
export function screenScale(): { pointsPerMm: number; exact: boolean } {
  const id = Platform.select({ ios: Device.modelId?.replace('iPhone', ''), android: Device.modelName?.replace(/ /g, '') })
  const phone = id && PHONES.find(([, , ids]) => ids.split(' ').includes(id))
  if (!phone) return { pointsPerMm: TYPICAL_POINTS_PER_MM, exact: false }
  const { width, height } = Dimensions.get('screen')
  const widthMm = (phone[0] / phone[1]) * 25.4
  return { pointsPerMm: Math.min(width, height) / widthMm, exact: true }
}

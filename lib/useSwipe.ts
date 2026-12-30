import { useMemo, useRef } from 'react'
import { AccessibilityInfo, Animated, Dimensions, PanResponder, Platform } from 'react-native'
import { useLanguage } from './i18n/LanguageProvider'

const EDGE = 30
const DISTANCE = 50
const SLIDE = 140
const useNativeDriver = Platform.OS !== 'web'

/** Sideways swipes that step through a series; `onStep` gets 1 for the next one and -1 for the one before. */
export function useSwipe(canStep: (by: 1 | -1) => boolean, onStep: (by: 1 | -1) => void) {
  const { isRTL } = useLanguage()
  const x = useRef(new Animated.Value(0)).current
  const busy = useRef(false)
  const latest = useRef({ canStep, onStep, isRTL })
  latest.current = { canStep, onStep, isRTL }

  const panHandlers = useMemo(() => {
    const direction = (dx: number) => (dx < 0 !== latest.current.isRTL ? 1 : -1)
    const slide = (toValue: number) => new Promise<void>(done => {
      Animated.timing(x, { toValue, duration: 130, useNativeDriver }).start(() => done())
    })
    const settle = () => { Animated.spring(x, { toValue: 0, bounciness: 0, useNativeDriver }).start() }

    async function release(dx: number, vx: number) {
      const by = direction(dx)
      const far = Math.abs(dx) > DISTANCE || (Math.abs(vx) > 0.4 && Math.abs(dx) > 15)
      if (!far || !latest.current.canStep(by)) return settle()
      busy.current = true
      const still = await AccessibilityInfo.isReduceMotionEnabled().catch(() => false)
      const side = Math.sign(dx)
      if (!still) await slide(side * SLIDE)
      latest.current.onStep(by)
      x.setValue(still ? 0 : -side * SLIDE)
      if (!still) await slide(0)
      busy.current = false
    }

    return PanResponder.create({
      // The screen's edges belong to the system's back swipe.
      onMoveShouldSetPanResponder: (_, { moveX, dx, dy }) => {
        // x0 isn't filled in yet at this point.
        const start = moveX - dx
        return !busy.current && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.5
          && start > EDGE && start < Dimensions.get('window').width - EDGE
      },
      onPanResponderMove: (_, { dx }) => x.setValue(latest.current.canStep(direction(dx)) ? dx : dx / 4),
      onPanResponderRelease: (_, { dx, vx }) => { release(dx, vx) },
      onPanResponderTerminate: settle,
      onPanResponderTerminationRequest: () => false,
    }).panHandlers
  }, [x])

  const style = { transform: [{ translateX: x }], opacity: x.interpolate({ inputRange: [-SLIDE, 0, SLIDE], outputRange: [0, 1, 0], extrapolate: 'clamp' }) }
  return { panHandlers, style }
}

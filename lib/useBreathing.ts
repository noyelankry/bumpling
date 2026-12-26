import { useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, Platform } from 'react-native'

const IN_MS = 4000
const OUT_MS = 6000

/** Paces slow breathing while `active`: `inhale` flips each phase and `scale` follows it, unless motion is reduced. */
export function useBreathing(active: boolean) {
  const progress = useRef(new Animated.Value(0)).current
  const [inhale, setInhale] = useState(true)
  const [still, setStill] = useState(false)

  useEffect(() => { AccessibilityInfo.isReduceMotionEnabled().then(setStill) }, [])

  useEffect(() => {
    if (!active) return
    let stopped = false
    const breathe = (breathingIn: boolean) => {
      setInhale(breathingIn)
      Animated.timing(progress, {
        toValue: breathingIn ? 1 : 0,
        duration: breathingIn ? IN_MS : OUT_MS,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: Platform.OS !== 'web',
      }).start(({ finished }) => { if (finished && !stopped) breathe(!breathingIn) })
    }
    progress.setValue(0)
    breathe(true)
    return () => { stopped = true; progress.stopAnimation() }
  }, [active, progress])

  return { inhale, scale: still ? 1 : progress.interpolate({ inputRange: [0, 1], outputRange: [1, 1.13] }) }
}

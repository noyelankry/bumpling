import { useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, StyleSheet, TouchableOpacity } from 'react-native'
import { TextInput } from './TextInput'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { colors, radius, spacing } from '../lib/theme'
import { useLanguage } from '../lib/i18n/LanguageProvider'

/** Slides open over the row it sits in, from the search icon's side, and slides shut before `onClose`. */
export function SearchBar({ value, onChange, onClose }: { value: string; onChange: (value: string) => void; onClose: () => void }) {
  const { t } = useTranslation('brainDump')
  const { isRTL } = useLanguage()
  const [open] = useState(() => new Animated.Value(0))
  const closing = useRef(false)

  async function slide(toValue: number, then?: () => void) {
    const still = await AccessibilityInfo.isReduceMotionEnabled()
    Animated.timing(open, { toValue, duration: still ? 0 : 220, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(then)
  }

  useEffect(() => { slide(1) }, [])

  function close() {
    if (closing.current) return
    closing.current = true
    slide(0, onClose)
  }

  return (
    <Animated.View style={[styles.bar, { opacity: open, width: open.interpolate({ inputRange: [0, 1], outputRange: ['12%', '100%'] }) }]}>
      <Ionicons name="search" size={18} color={colors.textMuted} />
      <TextInput
        style={[styles.input, isRTL && styles.inputRTL]}
        value={value}
        onChangeText={onChange}
        onBlur={() => { if (!value.trim()) close() }}
        placeholder={t('search')}
        placeholderTextColor={colors.textSecondary}
        accessibilityLabel={t('search')}
        autoFocus
        autoCorrect={false}
        returnKeyType="search"
      />
      <TouchableOpacity onPress={close} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('closeSearch')}>
        <Ionicons name="close" size={20} color={colors.textMuted} />
      </TouchableOpacity>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  bar:      { position: 'absolute', top: 0, bottom: 0, end: 0, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  input:    { flex: 1, minWidth: 0, height: 42, paddingVertical: 0, fontSize: 15, color: colors.textPrimary, textAlign: 'left' },
  inputRTL: { textAlign: 'right' },
})

import { createContext, useContext } from 'react'
import { I18nManager, Platform, StyleSheet, Text as RNText, type TextProps } from 'react-native'

// Native swaps textAlign left/right in RTL and web doesn't; undo it so styles mean the same on both.
const swapped = Platform.OS !== 'web' && I18nManager.isRTL
const SWAP = { left: 'right', right: 'left' } as const

const Nested = createContext(false)

export function Text({ style, ...props }: TextProps) {
  const nested = useContext(Nested)
  if (Platform.OS === 'web' && !nested && document.documentElement.dir === 'rtl') {
    // Text with only numbers would otherwise sit on the left.
    return <Nested.Provider value><RNText {...props} style={[{ textAlign: 'right' }, style]} /></Nested.Provider>
  }
  if (!swapped || nested) return <RNText {...props} style={style} />

  const align = StyleSheet.flatten(style)?.textAlign ?? 'right'
  const textAlign = align === 'left' || align === 'right' ? SWAP[align] : align
  return (
    <Nested.Provider value>
      <RNText {...props} style={[style, { textAlign }]} />
    </Nested.Provider>
  )
}

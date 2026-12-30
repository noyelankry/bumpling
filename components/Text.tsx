import { Children, createContext, useContext } from 'react'
import { I18nManager, Platform, StyleSheet, Text as RNText, type TextProps } from 'react-native'
import { fonts } from '../lib/theme'

// Native swaps textAlign left/right in RTL and web doesn't; undo it so styles mean the same on both.
const swapped = Platform.OS !== 'web' && I18nManager.isRTL
const SWAP = { left: 'right', right: 'left' } as const

const Nested = createContext(false)

// Poppins has no Hebrew, and iPhone would fill in with Arial Hebrew instead of its own system font.
const HEADLINES: unknown[] = [fonts.headline, fonts.headlineBold]
const SYSTEM_HEADLINE = { fontFamily: undefined, fontWeight: '600' } as const

function hebrewHeadline({ style, children }: TextProps): boolean {
  return Platform.OS !== 'web'
    && Children.toArray(children).some(child => typeof child === 'string' && /[\u0590-\u05FF]/.test(child))
    && HEADLINES.includes(StyleSheet.flatten(style)?.fontFamily)
}

export function Text({ style: given, ...props }: TextProps) {
  const nested = useContext(Nested)
  const style: TextProps['style'] = hebrewHeadline({ style: given, children: props.children }) ? [given, SYSTEM_HEADLINE] : given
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

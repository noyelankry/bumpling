import { Platform, TextInput as RNTextInput, type TextInputProps } from 'react-native'
import type { Ref } from 'react'
import { useLanguage } from '../lib/i18n/LanguageProvider'

export function TextInput(props: TextInputProps & { ref?: Ref<RNTextInput> }) {
  const { mirrorStyles } = useLanguage()
  // An empty box has no text to take its direction from, so the web would lay a Hebrew hint out left to right.
  const dir = mirrorStyles && !props.value ? { dir: 'rtl' } : undefined
  return <RNTextInput {...props} {...dir} />
}

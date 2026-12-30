import { Linking, Platform } from 'react-native'
import Constants from 'expo-constants'
import * as Device from 'expo-device'
import i18next from './i18n'
import { showAlert } from './alert'

/** Until this is filled in, the app offers no way to write to us. */
export const SUPPORT_EMAIL = ''

export function appVersion(): string {
  const { version = '—', extra } = Constants.expoConfig ?? {}
  return extra?.commit ? `${version} (${extra.commit})` : version
}

/** Opens an email she can read and change before sending. Nothing is sent by itself. */
export async function reportProblem(): Promise<void> {
  const t = i18next.getFixedT(i18next.language, 'support')
  const phone = [Device.modelName, Platform.OS, Platform.Version].filter(Boolean).join(', ')
  const body = `${t('emailIntro')}\n\n\n\n${t('emailPrivacy')}\n\n---\nBumpling ${appVersion()}\n${phone}`
  try {
    await Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(t('emailSubject'))}&body=${encodeURIComponent(body)}`)
  } catch {
    showAlert(t('noMailTitle'), t('noMailBody', { email: SUPPORT_EMAIL }))
  }
}

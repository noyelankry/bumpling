import { useEffect, useState } from 'react'
import { View, Text, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native'
import { Stack, useRouter, useSegments } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useFonts as usePoppinsFonts, Poppins_600SemiBold } from '@expo-google-fonts/poppins'
import { useFonts as useDMSansFonts, DMSans_400Regular } from '@expo-google-fonts/dm-sans'
import { useFonts as useNotoSansHebrewFonts, NotoSansHebrew_400Regular, NotoSansHebrew_600SemiBold, NotoSansHebrew_700Bold } from '@expo-google-fonts/noto-sans-hebrew'
import { supabase } from '../lib/supabase'
import { currentUserId, verifySession } from '../lib/session'
import { DEV_BYPASS_KEY, allowDevBypass } from '../lib/devBypass'
import { hasLMP, hasCompletedCatchUp, hasCompletedBooked } from '../lib/carePlan'
import { clearAccount } from '../lib/clearAccount'
import { LoadFailed } from '../components/LoadFailed'
import { retryConsent } from '../lib/consent'
import { isPartner, isRedeeming, PENDING_INVITE_KEY } from '../lib/partnerInvite'
import { isResettingPassword } from '../lib/passwordReset'
import { fonts, colors, spacing } from '../lib/theme'
import '../lib/i18n'
import { LanguageProvider, useLanguage } from '../lib/i18n/LanguageProvider'
import { usePushNotifications } from '../lib/pushNotifications'
import { useReminderSync } from '../lib/reminders'
import { DesktopWebFrame } from '../components/DesktopWebFrame'
import { ONBOARDING_KEY } from '../lib/onboarding'
import { watchForCrashes } from '../lib/crashReport'
import { moveOldStorage } from '../lib/oldStorage'
import { useTranslation } from 'react-i18next'

export { ErrorScreen as ErrorBoundary } from '../components/ErrorScreen'

watchForCrashes()

// Only true on the GitHub Pages preview build (see .github/workflows/deploy-pages.yml)
// — a persistent, impossible-to-miss reminder that this public URL isn't the
// real app: no live backend, nothing saved to a real server.
function PreviewBanner() {
  if (process.env.EXPO_PUBLIC_PREVIEW_BUILD !== 'true') return null
  return (
    <View style={previewStyles.banner}>
      <Text style={previewStyles.text}>Preview build — work in progress, no real backend, nothing is saved to a server</Text>
    </View>
  )
}

function PushNotifications({ userId }: { userId: string | null | undefined }) {
  const { language } = useLanguage()
  usePushNotifications(userId, language)
  useReminderSync(userId, language)
  return null
}

// Over everything: without the pregnancy, the app can't tell her account from a new one.
function PregnancyNotLoaded({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation('common')
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background, justifyContent: 'center', padding: spacing.md }]}>
      <LoadFailed title={t('accountNotLoaded')} onRetry={onRetry} />
    </View>
  )
}

const previewStyles = StyleSheet.create({
  banner: { backgroundColor: colors.urgent, paddingVertical: 5, paddingHorizontal: spacing.sm },
  text: { fontSize: 10.5, fontWeight: '700', color: '#fff', textAlign: 'center' },
})

// Sets the bundled body font once at the root. On web this relies on real DOM
// font-family inheritance to reach every Text without touching each screen's
// styles; on native it only covers Text nodes that don't set their own
// fontFamily, since RN Text (unlike web) doesn't inherit font-family from an
// ancestor View.
const rootFontStyle = { fontFamily: fonts.sans } as any

// Nothing may read the phone's storage before the move is done.
export default function RootLayout() {
  const [ready, setReady] = useState(false)
  useEffect(() => { moveOldStorage().catch(() => {}).finally(() => setReady(true)) }, [])
  return ready ? <App /> : <View style={{ flex: 1, backgroundColor: colors.background }} />
}

function App() {
  // Non-blocking: don't gate the whole app on font load. If it hangs or fails
  // for any environmental reason (slow network, browser quirk), text still
  // renders immediately on the fallback font and swaps in Poppins/DM Sans
  // once ready — standard web font-loading behavior, and it means a font
  // issue can never present as a fully blank app.
  usePoppinsFonts({ Poppins_600SemiBold })
  useDMSansFonts({ DMSans_400Regular })
  useNotoSansHebrewFonts({ NotoSansHebrew_400Regular, NotoSansHebrew_600SemiBold, NotoSansHebrew_700Bold })
  const [userId, setUserId] = useState<string | null | undefined>(undefined)
  const router = useRouter()
  const segments = useSegments()
  const [loadFailed, setLoadFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    currentUserId().then(id => {
      setUserId(id)
      if (id) { verifySession(); retryConsent(id) }
    })

    const { data: listener } = supabase.auth.onAuthStateChange(event => {
      if (event === 'SIGNED_OUT') {
        // First, so a routing check still running for the old account is cancelled.
        setUserId(null)
        return clearAccount()
      }
      // Not awaited: Supabase waits for this callback, so asking it for the session here would block both.
      currentUserId().then(setUserId)
    })

    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (userId === undefined) return

    let cancelled = false
    ;(async () => {
      // Auth.tsx navigates itself once these are done.
      if (isRedeeming() || isResettingPassword()) return

      const inAuth = segments[0] === '(auth)'
      const devBypass = allowDevBypass && (await AsyncStorage.getItem(DEV_BYPASS_KEY)) === 'true'
      if (cancelled) return

      if (userId || devBypass) {
        const path = (segments as string[]).join('/')

        // Signed in, but the invite code isn't used yet: Auth.tsx finishes that first.
        if (userId && await AsyncStorage.getItem(PENDING_INVITE_KEY)) {
          if (!cancelled && path !== '(auth)/login') router.replace('/(auth)/login')
          return
        }

        // A partner has no onboarding steps of their own — LMP/catch-up/
        // booked all belong to mom. hasLMP() etc. below already resolve
        // through *her* pregnancy for a partner (see carePlan.ts), so once
        // she's done, a partner lands in the same (tabs) navigator as the
        // owner; the only partner-specific case is while she hasn't set an
        // LMP yet at all, which has nothing to show except a wait state.
        if (userId) {
          const partner = await isPartner()
          if (cancelled) return
          if (partner) {
            const lmpSet = await hasLMP()
            if (cancelled) return
            setLoadFailed(lmpSet === null)
            if (lmpSet === null) return
            if (!lmpSet) {
              if (path !== 'partner-home') router.replace('/partner-home')
              return
            }
            if ((inAuth && path !== '(auth)/onboarding') || path === 'partner-home') router.replace('/(tabs)')
            return
          }
        }

        const lmpSet = await hasLMP()
        if (cancelled) return
        setLoadFailed(lmpSet === null)
        if (lmpSet === null) return

        if (!lmpSet && path !== '(auth)/lmp') {
          router.replace('/(auth)/lmp')
          return
        }

        if (lmpSet) {
          const catchUpDone = await hasCompletedCatchUp()
          if (cancelled) return

          if (!catchUpDone && path !== '(auth)/catch-up') {
            router.replace('/(auth)/catch-up')
            return
          }

          if (catchUpDone) {
            const bookedDone = await hasCompletedBooked()
            if (cancelled) return

            if (!bookedDone && path !== '(auth)/booked' && path !== 'add-item') {
              router.replace('/(auth)/booked')
              return
            }
            if (bookedDone && inAuth && path !== '(auth)/onboarding') router.replace('/(tabs)')
          }
        }
        return
      }

      setLoadFailed(false)
      const onboardingSeen = (await AsyncStorage.getItem(ONBOARDING_KEY)) === 'true'
      if (cancelled) return

      // Reachable without an account — e.g. tapped from the signup consent
      // checkboxes — so they can't bounce the visitor back to onboarding/login.
      const path = (segments as string[]).join('/')
      if (path === 'privacy-policy' || path === 'terms-of-service') return

      if (!onboardingSeen && segments[0] !== '(auth)') {
        router.replace('/(auth)/onboarding')
        return
      }

      // The other (auth) screens are setup steps that need an account.
      if (onboardingSeen && path !== '(auth)/login' && path !== '(auth)/onboarding') {
        router.replace('/(auth)/login')
      }
    })()

    return () => { cancelled = true }
  }, [userId, segments, attempt])

  return (
    <LanguageProvider>
      <StatusBar style={segments[0] === 'bump-camera' ? 'light' : 'dark'} />
      {/* Edge-to-edge Android windows don't shrink for the keyboard; iOS screens handle it themselves. */}
      <KeyboardAvoidingView style={[{ flex: 1 }, rootFontStyle]} enabled={Platform.OS === 'android'} behavior={Platform.OS === 'android' ? 'padding' : undefined}>
        <PushNotifications userId={userId} />
        <PreviewBanner />
        <DesktopWebFrame>
          <Stack screenOptions={{ headerShown: false }} />
          {loadFailed && <PregnancyNotLoaded onRetry={() => setAttempt(n => n + 1)} />}
        </DesktopWebFrame>
      </KeyboardAvoidingView>
    </LanguageProvider>
  )
}

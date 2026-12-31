import { useEffect, useState } from 'react'
import { View, TouchableOpacity, StyleSheet, ActivityIndicator, KeyboardAvoidingView, ScrollView, Platform } from 'react-native'
import { Text } from './Text'
import { TextInput } from './TextInput'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import type { User } from '@supabase/supabase-js'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { supabase } from '../lib/supabase'
import { colors, spacing, radius, fonts } from '../lib/theme'
import { DEV_BYPASS_KEY, allowDevBypass } from '../lib/devBypass'
import { useLanguage } from '../lib/i18n/LanguageProvider'
import { recordConsent } from '../lib/consent'
import { isPartner, redeemInvite, setRedeeming, PENDING_INVITE_KEY } from '../lib/partnerInvite'
import { currentUserId } from '../lib/session'
import { authProblem, MIN_PASSWORD_LENGTH } from '../lib/authProblem'
import { showAlert } from '../lib/alert'
import { BabyMark } from './illustrations'
import { ForgotPassword } from './ForgotPassword'

function Checkbox({ checked, onPress, children }: { checked: boolean; onPress: () => void; children: React.ReactNode }) {
  return (
    <TouchableOpacity style={styles.checkboxRow} onPress={onPress} activeOpacity={0.7} accessibilityRole="checkbox" aria-checked={checked}>
      <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
        {checked && <Ionicons name="checkmark" size={14} color="#fff" />}
      </View>
      <Text style={styles.checkboxText}>{children}</Text>
    </TouchableOpacity>
  )
}

export default function Auth() {
  const { t } = useTranslation('auth')
  const { t: tSupport } = useTranslation('support')
  const { isRTL, mirrorStyles } = useLanguage()
  const router = useRouter()
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken' | 'invalid' | 'failed'>('idle')
  const [usernameAttempt, setUsernameAttempt] = useState(0)
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [agreedTerms, setAgreedTerms] = useState(false)
  const [agreedHealthData, setAgreedHealthData] = useState(false)
  const [agreedAge, setAgreedAge] = useState(false)
  const [confirmationPending, setConfirmationPending] = useState(false)
  const [forgot, setForgot] = useState(false)
  const [inviteCode, setInviteCode] = useState('')
  const [inviteWaiting, setInviteWaiting] = useState(false)

  const canSignUp = mode === 'signin' || (agreedTerms && agreedHealthData && agreedAge && usernameStatus === 'available' && password.length >= MIN_PASSWORD_LENGTH)

  useEffect(() => {
    if (mode !== 'signup') return
    const trimmed = username.trim()
    if (trimmed.length === 0) { setUsernameStatus('idle'); return }
    if (trimmed.length < 3 || !/^[a-zA-Z0-9_]+$/.test(trimmed)) { setUsernameStatus('invalid'); return }
    setUsernameStatus('checking')
    let gone = false
    const handle = setTimeout(async () => {
      const { data, error } = await supabase.rpc('username_available', { check_username: trimmed })
      if (!gone) setUsernameStatus(error ? 'failed' : data ? 'available' : 'taken')
    }, 400)
    return () => { gone = true; clearTimeout(handle) }
  }, [username, mode, usernameAttempt])

  // Signed in earlier, but the connection failed before the code was used.
  useEffect(() => {
    Promise.all([AsyncStorage.getItem(PENDING_INVITE_KEY), currentUserId()]).then(([code, userId]) => {
      if (code && userId) retryInvite()
    })
  }, [])

  // Uses the typed code, or one saved earlier. A saved one may already have worked with the answer lost on the way.
  async function redeemCode(): Promise<'none' | 'joined' | 'invalid' | 'failed'> {
    const typed = inviteCode.trim()
    const code = typed || (await AsyncStorage.getItem(PENDING_INVITE_KEY)) || ''
    if (!code) return 'none'
    let result = await redeemInvite(code)
    if (result === 'invalid' && !typed && await isPartner()) result = 'joined'
    if (result === 'failed') await AsyncStorage.setItem(PENDING_INVITE_KEY, code)
    else await AsyncStorage.removeItem(PENDING_INVITE_KEY)
    setInviteCode('')
    if (result === 'invalid') showAlert(t('error'), t('inviteCodeInvalid'))
    return result
  }

  function continueAfterCode(result: 'none' | 'joined' | 'invalid' | 'failed') {
    setInviteWaiting(result === 'failed')
    if (result === 'failed') return
    if (result === 'joined') showAlert(t('inviteJoinedTitle'), t('inviteJoined'))
    // From the tabs, the root layout goes on to whatever this account needs next.
    router.replace(result === 'joined' ? '/partner-home' : '/(tabs)')
  }

  async function finishSignIn(user: User) {
    await AsyncStorage.removeItem(DEV_BYPASS_KEY)
    await recordConsent(user.id)
    const result = await redeemCode()
    setRedeeming(false)
    setLoading(false)
    return result
  }

  async function retryInvite() {
    setInviteWaiting(true)
    setLoading(true)
    const result = await redeemCode()
    setLoading(false)
    continueAfterCode(result)
  }

  async function skipInvite() {
    await AsyncStorage.removeItem(PENDING_INVITE_KEY)
    continueAfterCode('none')
  }

  async function submit() {
    if (!canSignUp) return
    setLoading(true)
    // Before the sign-in itself: the root layout reacts the moment a session appears.
    setRedeeming(!!(inviteCode.trim() || (await AsyncStorage.getItem(PENDING_INVITE_KEY))))
    try {
      const { data, error } = mode === 'signin'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password, options: { data: { username: username.trim() } } })
      if (error) return showAlert(t(mode === 'signin' ? 'signInFailed' : 'signUpFailed'), authProblem(error))
      if (data.user && data.session) {
        const result = await finishSignIn(data.user)
        if (result !== 'none') continueAfterCode(result)
        return
      }
      // No session until the email is confirmed: the code waits for the first sign-in.
      if (inviteCode.trim()) await AsyncStorage.setItem(PENDING_INVITE_KEY, inviteCode.trim())
      setConfirmationPending(true)
    } finally {
      setRedeeming(false)
      setLoading(false)
    }
  }

  async function devSkip() {
    await AsyncStorage.setItem(DEV_BYPASS_KEY, 'true')
    router.replace('/(tabs)')
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={[styles.blobTopLeft, mirrorStyles && styles.blobTopLeftRTL]} />
      <View style={[styles.blobBottomLeft, mirrorStyles && styles.blobBottomLeftRTL]} />
      <View style={[styles.blobBottomRight, mirrorStyles && styles.blobBottomRightRTL]} />

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

          <View style={styles.logoArea}>
            <View style={styles.mascotWrap}>
              <BabyMark size={130} />
              <View style={[styles.heartAccent, mirrorStyles && styles.heartAccentRTL]}>
                <Ionicons name="heart" size={22} color={colors.primary} />
              </View>
            </View>
            <Text style={styles.logoText} numberOfLines={1} adjustsFontSizeToFit>TINY FIST BUMP</Text>
            <Text style={styles.logoSub}>
              {mode === 'signin' || inviteWaiting ? t('welcomeBack') : t('createAccount')}
            </Text>
          </View>

          {inviteWaiting && (
            <View style={styles.form}>
              <View style={styles.confirmationBox}>
                <Ionicons name="people-outline" size={32} color={colors.primary} />
                <Text style={styles.confirmationTitle} accessibilityRole="header">{t('inviteWaitingTitle')}</Text>
                <Text style={styles.confirmationBody}>{t('inviteWaitingBody')}</Text>
              </View>
              <TouchableOpacity style={[styles.primaryBtn, loading && styles.primaryBtnDisabled]} onPress={retryInvite} disabled={loading} accessibilityRole="button">
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>{tSupport('tryAgain')}</Text>}
              </TouchableOpacity>
              <TouchableOpacity style={styles.switchMode} onPress={skipInvite} disabled={loading} accessibilityRole="button">
                <Text style={styles.switchModeLink}>{t('inviteSkip')}</Text>
              </TouchableOpacity>
            </View>
          )}

          {confirmationPending && !inviteWaiting && (
            <View style={styles.form}>
              <View style={styles.confirmationBox}>
                <Ionicons name="mail-outline" size={32} color={colors.primary} />
                <Text style={styles.confirmationTitle}>{t('checkEmailTitle')}</Text>
                <Text style={styles.confirmationBody}>{t('checkEmailBody', { email })}</Text>
              </View>
              <TouchableOpacity style={styles.switchMode} onPress={() => { setConfirmationPending(false); setMode('signin') }}>
                <Text style={styles.switchModeText}>
                  <Text style={styles.switchModeLink}>{t('backToSignIn')}</Text>
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {forgot && !inviteWaiting && (
            <ForgotPassword
              initialEmail={email}
              onBack={() => setForgot(false)}
              onDone={async user => {
                const result = await finishSignIn(user)
                setForgot(false)
                continueAfterCode(result)
              }}
            />
          )}

          {!confirmationPending && !forgot && !inviteWaiting && (
          <View style={styles.form}>
            {mode === 'signup' && (
              <View style={styles.inputGroup}>
                <Text style={styles.label}>{t('username')}</Text>
                <View style={[styles.inputRow, isRTL && styles.inputRowLTR]}>
                  <Text style={styles.usernamePrefix}>@</Text>
                  <TextInput
                    style={styles.input}
                    value={username}
                    onChangeText={v => setUsername(v.replace(/^@+/, ''))}
                    placeholder={t('usernamePlaceholder')}
                    placeholderTextColor={colors.textSecondary}
                    autoCapitalize="none"
                  />
                </View>
                {usernameStatus === 'checking' && <Text style={styles.usernameHint}>{t('usernameChecking')}</Text>}
                {usernameStatus === 'available' && <Text style={[styles.usernameHint, styles.usernameOk]}>{t('usernameAvailable')}</Text>}
                {usernameStatus === 'taken' && <Text style={[styles.usernameHint, styles.usernameBad]}>{t('usernameTaken')}</Text>}
                {usernameStatus === 'invalid' && <Text style={[styles.usernameHint, styles.usernameBad]}>{t('usernameInvalid')}</Text>}
                {usernameStatus === 'failed' && (
                  <Text style={[styles.usernameHint, styles.usernameBad]}>
                    {t('usernameNotChecked')}{' '}
                    <Text style={styles.usernameRetry} onPress={() => setUsernameAttempt(n => n + 1)} accessibilityRole="button">{tSupport('tryAgain')}</Text>
                  </Text>
                )}
              </View>
            )}

            <View style={styles.inputGroup}>
              <Text style={styles.label}>{t('email')}</Text>
              <View style={styles.inputRow}>
                <Ionicons name="mail-outline" size={18} color={colors.textSecondary} />
                <TextInput
                  style={[styles.input, isRTL && styles.inputRTL]}
                  value={email}
                  onChangeText={setEmail}
                  placeholder={t('emailPlaceholder')}
                  placeholderTextColor={colors.textSecondary}
                  autoCapitalize="none"
                  keyboardType="email-address"
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>{t('password')}</Text>
              <View style={styles.inputRow}>
                <Ionicons name="lock-closed-outline" size={18} color={colors.textSecondary} />
                <TextInput
                  style={[styles.input, isRTL && styles.inputRTL]}
                  value={password}
                  onChangeText={setPassword}
                  placeholder={t('passwordPlaceholder')}
                  placeholderTextColor={colors.textSecondary}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity onPress={() => setShowPassword(v => !v)} hitSlop={8}>
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={colors.textSecondary}
                  />
                </TouchableOpacity>
              </View>
              {mode === 'signup' && (
                <Text style={[styles.usernameHint, password.length > 0 && password.length < MIN_PASSWORD_LENGTH && styles.usernameBad]}>
                  {t('forgot.passwordHint', { count: MIN_PASSWORD_LENGTH })}
                </Text>
              )}
              {mode === 'signin' && (
                <TouchableOpacity style={styles.forgot} onPress={() => setForgot(true)} hitSlop={8} accessibilityRole="button">
                  <Text style={styles.forgotText}>{t('forgotPassword')}</Text>
                </TouchableOpacity>
              )}
            </View>

            {mode === 'signup' && (
              <View style={styles.inputGroup}>
                <Text style={styles.label}>{t('inviteCodeLabel')}</Text>
                <View style={styles.inputRow}>
                  <Ionicons name="people-outline" size={18} color={colors.textSecondary} />
                  <TextInput
                    style={[styles.input, isRTL && styles.inputRTL]}
                    value={inviteCode}
                    onChangeText={v => setInviteCode(v.toUpperCase())}
                    placeholder={t('inviteCodePlaceholder')}
                    placeholderTextColor={colors.textSecondary}
                    autoCapitalize="characters"
                  />
                </View>
                <Text style={styles.usernameHint}>{t('inviteCodeHint')}</Text>
              </View>
            )}

            {mode === 'signup' && (
              <View style={styles.consentGroup}>
                <Checkbox checked={agreedTerms} onPress={() => setAgreedTerms(v => !v)}>
                  {t('consent.termsPrefix')}
                  <Text style={styles.consentLink} onPress={() => router.push('/terms-of-service')}>{t('consent.termsLink')}</Text>
                  {t('consent.termsAnd')}
                  <Text style={styles.consentLink} onPress={() => router.push('/privacy-policy')}>{t('consent.privacyLink')}</Text>
                </Checkbox>
                <Checkbox checked={agreedHealthData} onPress={() => setAgreedHealthData(v => !v)}>
                  {t('consent.healthData')}
                </Checkbox>
                <Checkbox checked={agreedAge} onPress={() => setAgreedAge(v => !v)}>
                  {t('consent.ageAttestation')}
                </Checkbox>
              </View>
            )}

            <TouchableOpacity
              activeOpacity={0.85}
              style={[styles.primaryBtn, (loading || !canSignUp) && styles.primaryBtnDisabled]}
              onPress={submit}
              disabled={loading || !canSignUp}
            >
              {loading
                ? <ActivityIndicator color="#fff" />
                : <Text style={styles.primaryBtnText}>{mode === 'signin' ? t('signIn') : t('signUp')}</Text>
              }
            </TouchableOpacity>

            <TouchableOpacity style={styles.switchMode} onPress={() => setMode(m => m === 'signin' ? 'signup' : 'signin')}>
              <Text style={styles.switchModeText}>
                {mode === 'signin' ? t('noAccount') : t('haveAccount')}
                <Text style={styles.switchModeLink}>
                  {mode === 'signin' ? t('signUp') : t('signIn')}
                </Text>
              </Text>
            </TouchableOpacity>

            {mode === 'signin' && (
              <TouchableOpacity style={styles.switchMode} onPress={() => setMode('signup')}>
                <Text style={styles.switchModeText}>
                  <Text style={styles.switchModeLink}>{t('haveInviteCode')}</Text>
                </Text>
              </TouchableOpacity>
            )}

            {/* TODO: Sign in with Apple / Google — see BACKEND.md Section 13. Needs an Apple Developer account first; Apple is then required alongside Google per App Store Guideline 4.8. */}
          </View>
          )}

          {allowDevBypass && (
            <TouchableOpacity style={styles.devSkip} onPress={devSkip}>
              <Text style={styles.devSkipText}>{t('devSkip')}</Text>
            </TouchableOpacity>
          )}

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const BLOB = 240

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, position: 'relative', overflow: 'hidden' },
  confirmationBox: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg },
  usernamePrefix: { fontSize: 16, color: colors.textSecondary },
  usernameHint: { fontSize: 12, color: colors.textSecondary, marginTop: 4 },
  usernameOk: { color: colors.sageDeep },
  usernameBad: { color: colors.urgent },
  usernameRetry: { fontWeight: '700', textDecorationLine: 'underline' },
  confirmationTitle: { fontFamily: fonts.headlineBold, fontSize: 20, color: colors.textPrimary, textAlign: 'center' },
  confirmationBody: { fontSize: 14, color: colors.textSecondary, textAlign: 'center', lineHeight: 20, paddingHorizontal: spacing.sm },
  scroll:    { flexGrow: 1, paddingHorizontal: spacing.md, justifyContent: 'center', paddingVertical: spacing.lg },

  blobTopLeft:     { position: 'absolute', top: -BLOB * 0.55, left: -BLOB * 0.55, width: BLOB, height: BLOB, borderRadius: BLOB / 2, backgroundColor: colors.peach },
  blobTopLeftRTL:  { left: 'auto', right: -BLOB * 0.55 },
  blobBottomLeft:  { position: 'absolute', bottom: -BLOB * 0.5, left: -BLOB * 0.5, width: BLOB * 0.75, height: BLOB * 0.75, borderRadius: BLOB * 0.375, backgroundColor: colors.peach },
  blobBottomLeftRTL: { left: 'auto', right: -BLOB * 0.5 },
  blobBottomRight: { position: 'absolute', bottom: -BLOB * 0.55, right: -BLOB * 0.55, width: BLOB, height: BLOB, borderRadius: BLOB / 2, backgroundColor: colors.peach },
  blobBottomRightRTL: { right: 'auto', left: -BLOB * 0.55 },

  logoArea:    { alignItems: 'center', marginBottom: spacing.lg },
  mascotWrap:  { width: 130, height: 130, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm },
  heartAccent: { position: 'absolute', top: 4, right: -6 },
  heartAccentRTL: { right: 'auto', left: -6 },
  logoText:    { fontFamily: fonts.headlineBold, fontSize: 30, color: colors.primary, letterSpacing: 1 },
  logoSub:     { fontFamily: fonts.headline, fontSize: 18, color: colors.textSecondary, marginTop: 4 },

  form:       { gap: spacing.md },
  inputGroup: { gap: 6 },
  label:      { fontSize: 13, fontWeight: '600', color: colors.textPrimary },
  inputRow:   { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.xl, paddingHorizontal: 16, paddingVertical: 14 },
  inputRowLTR: { flexDirection: 'row-reverse' },
  input:      { flex: 1, fontSize: 15, color: colors.textPrimary, padding: 0, textAlign: 'left' },
  inputRTL:   { textAlign: 'right' },

  consentGroup: { gap: spacing.xs },
  checkboxRow:  { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  checkbox:        { width: 20, height: 20, borderRadius: 5, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  checkboxChecked: { backgroundColor: colors.primary, borderColor: colors.primary },
  checkboxText:    { flex: 1, fontSize: 12.5, color: colors.textSecondary, lineHeight: 18 },
  consentLink:     { color: colors.primary, fontWeight: '700' },

  primaryBtn:         { backgroundColor: colors.textPrimary, borderRadius: radius.pill, paddingVertical: 16, alignItems: 'center', marginTop: spacing.xs, shadowColor: colors.textPrimary, shadowOpacity: 0.2, shadowRadius: 12, shadowOffset: { width: 0, height: 6 } },
  primaryBtnDisabled: { opacity: 0.6 },
  primaryBtnText:     { color: '#fff', fontSize: 16, fontWeight: '700' },
  switchMode:         { alignItems: 'center', paddingVertical: spacing.xs },
  forgot:             { alignSelf: 'flex-end', paddingTop: 4 },
  forgotText:         { fontSize: 13, color: colors.primary, fontWeight: '700' },
  switchModeText:     { fontSize: 14, color: colors.textSecondary },
  switchModeLink:     { color: colors.primary, fontWeight: '700' },
  devSkip:            { alignItems: 'center', marginTop: spacing.lg },
  devSkipText:        { fontSize: 12, color: colors.textSecondary, textDecorationLine: 'underline' },
})

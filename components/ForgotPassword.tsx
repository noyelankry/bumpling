import { useEffect, useRef, useState } from 'react'
import { View, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native'
import type { User } from '@supabase/supabase-js'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { Text } from './Text'
import { TextInput } from './TextInput'
import { colors, spacing, radius, fonts } from '../lib/theme'
import { supabase } from '../lib/supabase'
import { showAlert } from '../lib/alert'
import { authProblem, MIN_PASSWORD_LENGTH } from '../lib/authProblem'
import { setResettingPassword } from '../lib/passwordReset'
import { useLanguage } from '../lib/i18n/LanguageProvider'

export function ForgotPassword({ initialEmail, onDone, onBack }: {
  initialEmail: string
  onDone: (user: User) => Promise<void>
  onBack: () => void
}) {
  const { t } = useTranslation('auth')
  const { isRTL } = useLanguage()
  const [email, setEmail] = useState(initialEmail.trim())
  const [sent, setSent] = useState(false)
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  // A code works once, so a retry after a rejected password must not check it again.
  const user = useRef<User | null>(null)

  useEffect(() => () => setResettingPassword(false), [])

  const canSend = /^\S+@\S+\.\S+$/.test(email)
  const canSave = code.length >= 6 && password.length >= MIN_PASSWORD_LENGTH

  async function send() {
    setBusy(true)
    const { error } = await supabase.auth.resetPasswordForEmail(email)
    setBusy(false)
    if (error) return showAlert(t(error.status === 429 ? 'forgot.tooSoon' : 'forgot.failed'))
    if (sent) showAlert(t('forgot.resent'))
    setSent(true)
  }

  async function save() {
    setBusy(true)
    setResettingPassword(true)
    if (!user.current) {
      const { data, error } = await supabase.auth.verifyOtp({ email, token: code, type: 'recovery' })
      if (error || !data.user) {
        setResettingPassword(false)
        setBusy(false)
        return showAlert(t(!error || error.status === 403 ? 'forgot.codeWrong' : error.status === 429 ? 'forgot.tooSoon' : 'forgot.failed'))
      }
      user.current = data.user
    }
    const { error } = await supabase.auth.updateUser({ password })
    if (error && error.code !== 'same_password') {
      setBusy(false)
      return showAlert(error.code === 'weak_password' ? authProblem(error) : t('forgot.failed'))
    }
    setResettingPassword(false)
    await onDone(user.current)
  }

  async function leave() {
    if (user.current) await supabase.auth.signOut({ scope: 'local' })
    onBack()
  }

  return (
    <View style={styles.form}>
      <View style={styles.intro}>
        <Text style={styles.title}>{t('forgot.title')}</Text>
        <Text style={styles.body}>{sent ? t('forgot.sent', { email }) : t('forgot.body')}</Text>
      </View>

      {!sent ? (
        <View style={styles.inputGroup}>
          <Text style={styles.label}>{t('email')}</Text>
          <View style={styles.inputRow}>
            <Ionicons name="mail-outline" size={18} color={colors.textSecondary} />
            <TextInput
              style={[styles.input, isRTL && styles.inputRTL]}
              value={email}
              onChangeText={v => setEmail(v.trim())}
              placeholder={t('emailPlaceholder')}
              placeholderTextColor={colors.textSecondary}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              accessibilityLabel={t('email')}
            />
          </View>
        </View>
      ) : (
        <>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('forgot.code')}</Text>
            <View style={styles.inputRow}>
              <Ionicons name="keypad-outline" size={18} color={colors.textSecondary} />
              <TextInput
                style={[styles.input, isRTL && styles.inputRTL]}
                value={code}
                onChangeText={v => setCode(v.replace(/\D/g, ''))}
                keyboardType="number-pad"
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
                maxLength={10}
                accessibilityLabel={t('forgot.code')}
              />
            </View>
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('forgot.newPassword')}</Text>
            <View style={styles.inputRow}>
              <Ionicons name="lock-closed-outline" size={18} color={colors.textSecondary} />
              <TextInput
                style={[styles.input, isRTL && styles.inputRTL]}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoComplete="new-password"
                accessibilityLabel={t('forgot.newPassword')}
              />
              <TouchableOpacity onPress={() => setShowPassword(v => !v)} hitSlop={8}>
                <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.hint}>{t('forgot.passwordHint', { count: MIN_PASSWORD_LENGTH })}</Text>
          </View>
        </>
      )}

      <TouchableOpacity
        style={[styles.primaryBtn, (busy || !(sent ? canSave : canSend)) && styles.primaryBtnDisabled]}
        onPress={sent ? save : send}
        disabled={busy || !(sent ? canSave : canSend)}
        accessibilityRole="button"
      >
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>{t(sent ? 'forgot.save' : 'forgot.send')}</Text>}
      </TouchableOpacity>

      {sent && (
        <TouchableOpacity style={styles.link} onPress={send} disabled={busy} accessibilityRole="button">
          <Text style={styles.linkText}>{t('forgot.resend')}</Text>
        </TouchableOpacity>
      )}
      <TouchableOpacity style={styles.link} onPress={leave} disabled={busy} accessibilityRole="button">
        <Text style={styles.linkText}>{t('backToSignIn')}</Text>
      </TouchableOpacity>
    </View>
  )
}

const styles = StyleSheet.create({
  form:       { gap: spacing.md },
  intro:      { alignItems: 'center', gap: spacing.xs },
  title:      { fontFamily: fonts.headlineBold, fontSize: 20, color: colors.textPrimary, textAlign: 'center' },
  body:       { fontSize: 14, color: colors.textSecondary, textAlign: 'center', lineHeight: 20, paddingHorizontal: spacing.sm },
  inputGroup: { gap: 6 },
  label:      { fontSize: 13, fontWeight: '600', color: colors.textPrimary },
  inputRow:   { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.xl, paddingHorizontal: 16, paddingVertical: 14 },
  input:      { flex: 1, fontSize: 15, color: colors.textPrimary, padding: 0, textAlign: 'left' },
  inputRTL:   { textAlign: 'right' },
  hint:       { fontSize: 12, color: colors.textSecondary },
  primaryBtn:         { backgroundColor: colors.textPrimary, borderRadius: radius.pill, paddingVertical: 16, alignItems: 'center', marginTop: spacing.xs, shadowColor: colors.textPrimary, shadowOpacity: 0.2, shadowRadius: 12, shadowOffset: { width: 0, height: 6 } },
  primaryBtnDisabled: { opacity: 0.6 },
  primaryBtnText:     { color: '#fff', fontSize: 16, fontWeight: '700' },
  link:       { alignItems: 'center', paddingVertical: spacing.xs },
  linkText:   { fontSize: 14, color: colors.primary, fontWeight: '700' },
})

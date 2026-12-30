import { useEffect, useState } from 'react'
import { Alert, Keyboard, Platform, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { Text } from '../components/Text'
import { Field, Row, SaveButton, Section, SettingsScreen } from '../components/Settings'
import { colors, radius } from '../lib/theme'
import { type Partner, loadPartner, savePartner } from '../lib/partner'
import { partnerAccess, removePartnerAccess, sharePregnancy, type PartnerAccess } from '../lib/partnerInvite'
import { isValidEmail } from '../lib/validation'
import { goBack } from '../lib/navigation'
import { tryChange, tryLoad } from '../lib/saving'
import { showAlert } from '../lib/alert'
import { useUnsavedGuard } from '../lib/useUnsavedGuard'

export default function EditPartnerScreen() {
  const router = useRouter()
  const { t } = useTranslation('profile')
  const { t: tPregnancies } = useTranslation('pregnancies')
  const [saved, setSaved] = useState<Partner | null>(null)
  const [form, setForm] = useState<Partner>({ name: '', email: '' })
  const [access, setAccess] = useState<PartnerAccess>('none')
  const [sharing, setSharing] = useState(false)
  const [saving, setSaving] = useState(false)
  const back = () => goBack(router, '/profile')

  const linked = access !== 'none'
  const partnerName = saved?.name.trim().split(/\s+/)[0] || tPregnancies('partner')
  const emailChanged = !!saved && saved.email !== form.email
  const isDirty = emailChanged || (!!saved && saved.name !== form.name)
  const emailError = form.email.trim() !== '' && !isValidEmail(form.email)
  const allowLeave = useUnsavedGuard(isDirty)

  useEffect(() => {
    let gone = false
    tryLoad(Promise.all([loadPartner(), partnerAccess()])).then(loaded => {
      if (gone) return
      if (!loaded) return back()
      const [partner, now] = loaded
      setSaved(partner)
      setForm(partner)
      setAccess(now)
    })
    return () => { gone = true }
  }, [])

  async function save() {
    setSaving(true)
    // A new email means a different person, so the old one loses access.
    if (linked && emailChanged) {
      const removed = await tryChange(removePartnerAccess().then(() => true))
      if (!removed) return setSaving(false)
      setAccess('none')
    }
    const ok = await savePartner(form)
    setSaving(false)
    if (!ok) return showAlert(t('error'), t('saveError'))
    allowLeave()
    back()
  }

  function confirmSave() {
    Keyboard.dismiss()
    if (!(linked && emailChanged)) return save()
    if (Platform.OS === 'web') {
      if (window.confirm(t('partnerUnlinkConfirmWeb'))) save()
      return
    }
    Alert.alert(t('partnerUnlinkTitle'), t('partnerUnlinkBody'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('partnerUnlinkConfirmBtn'), style: 'destructive', onPress: save },
    ])
  }

  async function share() {
    setSharing(true)
    const shared = await tryChange(sharePregnancy().then(() => true))
    setSharing(false)
    if (shared) setAccess('connected')
  }

  function confirmShare() {
    const title = tPregnancies('shareTitle', { name: partnerName })
    const body = tPregnancies('shareBody', { name: partnerName })
    if (Platform.OS === 'web') {
      if (window.confirm(`${title}\n\n${body}`)) share()
      return
    }
    Alert.alert(title, body, [
      { text: t('cancel'), style: 'cancel' },
      { text: tPregnancies('shareConfirm'), onPress: share },
    ])
  }

  return (
    <SettingsScreen title={t('yourPartner')} onBack={back}>
      {saved && (
        <>
          {access === 'waiting' && !emailChanged && (
            <Section>
              <Row icon="heart" title={tPregnancies('share')} sub={tPregnancies('shareSub', { name: partnerName })} onPress={confirmShare} busy={sharing} />
            </Section>
          )}
          <Text style={styles.hint}>{t('partnerHint')}</Text>
          <Section>
            <Field label={t('partnerName')} value={form.name} onChangeText={name => setForm(f => ({ ...f, name }))} placeholder={t('partnerNamePlaceholder')} />
            <Field
              label={t('partnerEmail')}
              value={form.email}
              onChangeText={email => setForm(f => ({ ...f, email }))}
              placeholder={t('partnerEmailPlaceholder')}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              error={emailError && t('emailInvalid')}
            />
          </Section>
          {access === 'connected' && !emailChanged && (
            <View style={styles.connected}>
              <Ionicons name="checkmark-circle" size={18} color={colors.scheduledDot} />
              <Text style={styles.connectedText}>{t('partnerConnected')}</Text>
            </View>
          )}
          <SaveButton onPress={confirmSave} disabled={!isDirty || emailError} saving={saving} />
        </>
      )}
    </SettingsScreen>
  )
}

const styles = StyleSheet.create({
  hint:          { fontSize: 14, lineHeight: 20, color: colors.textMuted, paddingHorizontal: 6, marginBottom: 16 },
  connected:     { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.sage, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 16 },
  connectedText: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.scheduledDot },
})

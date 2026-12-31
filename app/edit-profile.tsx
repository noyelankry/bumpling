import { useEffect, useState } from 'react'
import { Keyboard, StyleSheet } from 'react-native'
import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { Text } from '../components/Text'
import { Field, SaveButton, Section, SettingsScreen } from '../components/Settings'
import PhoneCountryPicker from '../components/PhoneCountryPicker'
import { colors } from '../lib/theme'
import { supabase } from '../lib/supabase'
import { currentUserId } from '../lib/session'
import { currentRole } from '../lib/carePlan'
import { loadProfile, setCachedProfile, type ProfileData } from '../lib/profileData'
import { loadMomPhone, saveMomPhone } from '../lib/momContact'
import { splitPhone, joinPhone, type PhoneCountry } from '../lib/phoneCountries'
import { isValidPhoneNumber } from '../lib/validation'
import { goBack } from '../lib/navigation'
import { showAlert } from '../lib/alert'
import { tryLoad } from '../lib/saving'
import { useUnsavedGuard } from '../lib/useUnsavedGuard'

type Form = { profile: ProfileData; country: PhoneCountry; number: string }

export default function EditProfileScreen() {
  const router = useRouter()
  const { t } = useTranslation('profile')
  const { t: tAuth } = useTranslation('auth')
  const { t: tCommon } = useTranslation('common')
  const [isPartnerView, setIsPartnerView] = useState(false)
  const [saved, setSaved] = useState<Form | null>(null)
  const [form, setForm] = useState<Form | null>(null)
  const [saving, setSaving] = useState(false)
  const back = () => goBack(router, '/profile')

  const isDirty = !!saved && !!form && (
    saved.profile.full_name !== form.profile.full_name || saved.profile.username !== form.profile.username ||
    saved.country.iso !== form.country.iso || saved.number !== form.number
  )
  const phoneError = !!form?.number.trim() && !isValidPhoneNumber(form.number)
  const allowLeave = useUnsavedGuard(isDirty)

  useEffect(() => {
    let gone = false
    tryLoad(Promise.all([loadProfile(), loadMomPhone(), currentRole()])).then(answers => {
      if (gone) return
      if (!answers) return back()
      const [profile, phone, role] = answers
      const loaded = { profile, ...splitPhone(phone) }
      setIsPartnerView(role === 'partner')
      setSaved(loaded)
      setForm(loaded)
    })
    return () => { gone = true }
  }, [])

  const setName = (key: 'full_name' | 'username') => (value: string) =>
    setForm(f => f && { ...f, profile: { ...f.profile, [key]: value } })

  /** The message to show if something went wrong. */
  async function persist(next: Form): Promise<string | null> {
    const { full_name, username } = next.profile
    if (username && username.toLowerCase() !== saved?.profile.username.toLowerCase()) {
      const { data: available } = await supabase.rpc('username_available', { check_username: username })
      if (available === false) return t('usernameTakenError')
    }
    const userId = await currentUserId()
    if (!userId) return t('saveError')
    const { error } = await supabase.from('profiles').update({
      full_name: full_name || null,
      username: username || null,
      updated_at: new Date().toISOString(),
    }).eq('id', userId)
    if (error?.code === '23505') return t('usernameTakenError')
    if (error?.code === '23514') return tAuth('usernameInvalid') // the server's minimum length
    if (error) return error.code ? t('saveError') : tCommon('changeFailedBody')
    await setCachedProfile(next.profile)
    if (!isPartnerView && !await saveMomPhone(joinPhone(next.country, next.number))) return t('saveError')
    return null
  }

  async function save() {
    if (!form) return
    Keyboard.dismiss()
    setSaving(true)
    const problem = await persist(form)
    setSaving(false)
    if (problem) return showAlert(t('error'), problem)
    allowLeave()
    back()
  }

  return (
    <SettingsScreen title={t('yourDetails')} onBack={back}>
      {form && (
        <>
          <Section>
            <Field label={t('fullName')} value={form.profile.full_name} onChangeText={setName('full_name')} placeholder={t('fullNamePlaceholder')} />
            <Field
              label={t('username')}
              value={form.profile.username}
              onChangeText={v => setName('username')(v.replace(/^@+/, ''))}
              placeholder={t('usernameFieldPlaceholder')}
              autoCapitalize="none"
              autoCorrect={false}
              ltr
              before={<Text style={styles.at}>@</Text>}
            />
            {!isPartnerView && (
              <Field
                label={t('phone')}
                value={form.number}
                onChangeText={number => setForm(f => f && { ...f, number })}
                placeholder={t('phonePlaceholder')}
                keyboardType="phone-pad"
                error={phoneError && t('phoneInvalid')}
                ltr
                before={<PhoneCountryPicker value={form.country} onChange={country => setForm(f => f && { ...f, country })} label={t('phoneCountryLabel')} />}
              />
            )}
          </Section>
          <SaveButton onPress={save} disabled={!isDirty || phoneError} saving={saving} />
        </>
      )}
    </SettingsScreen>
  )
}

const styles = StyleSheet.create({
  at: { fontSize: 16, color: colors.textSecondary },
})

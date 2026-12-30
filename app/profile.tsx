import { useCallback, useState } from 'react'
import { View, TouchableOpacity, StyleSheet, Alert, Platform, ActivityIndicator, Share, Switch } from 'react-native'
import { Image } from 'expo-image'
import { Text } from '../components/Text'
import { useFocusEffect, useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useTranslation } from 'react-i18next'
import { colors, radius, fonts } from '../lib/theme'
import { BabyMark, HeartLine } from '../components/illustrations'
import { PenIcon } from '../components/PenIcon'
import { Row, Section, Segments, SettingsScreen } from '../components/Settings'
import { supabase } from '../lib/supabase'
import { clearCarePlanData, loadLMP, currentRole, LAST_WEEK } from '../lib/carePlan'
import { loadConnectedMomName } from '../lib/partnerView'
import { gestationalAge, formatDate } from '../lib/pregnancy'
import { useToday } from '../lib/today'
import { DEV_BYPASS_KEY } from '../lib/devBypass'
import { resumeUpdates, useUpdates } from '../lib/updates'
import { goBack } from '../lib/navigation'
import { tryChange } from '../lib/saving'
import { reportProblem } from '../lib/support'
import { logOut } from '../lib/logOut'
import { showAlert } from '../lib/alert'
import { clearBrainDumpData } from '../lib/brainDump'
import { type Partner, loadPartner, clearPartnerData } from '../lib/partner'
import { clearBirthPrefsData } from '../lib/birthPrefs'
import { clearMomContactData } from '../lib/momContact'
import { clearContractionData } from '../lib/contractions'
import { clearShare } from '../lib/contractionShare'
import { bumpPhotosSupported, clearBumpPhotos } from '../lib/bumpPhotos'
import { clearNotePhotos, deletePhotoBackup, notePhotoBackupOn, notePhotosSupported, setNotePhotoBackup, syncNotePhotos } from '../lib/notePhotos'
import { exportMyData } from '../lib/dataExport'
import { EMPTY_PROFILE, type ProfileData, loadProfile, setCachedAvatar, clearProfileCache } from '../lib/profileData'
import { loadShowFruit, saveShowFruit } from '../lib/fruit'
import { clearWidget, loadWidgetSettings, saveWidgetSettings, widgetSupported, type WidgetSettings } from '../lib/widget'
import { remindersSupported } from '../lib/reminders'
import { deleteAvatars, uploadAvatar } from '../lib/avatar'
import { createInvite, partnerAccess, type PartnerAccess } from '../lib/partnerInvite'
import { lastSeenPrevious, loadPrevious, monthAndYear } from '../lib/previousPregnancies'
import { useLanguage } from '../lib/i18n/LanguageProvider'
import type { Language } from '../lib/i18n/languageStorage'
import { isValidEmail } from '../lib/validation'

export default function ProfileScreen() {
  const today = useToday()
  const router = useRouter()
  const { t } = useTranslation('profile')
  const { t: tFruit } = useTranslation('fruit')
  const { t: tWidget } = useTranslation('widget')
  const { t: tUpdates } = useTranslation('updates')
  const { t: tPregnancies } = useTranslation('pregnancies')
  const updates = useUpdates()
  const { t: tSupport } = useTranslation('support')
  const { language, mirrorStyles, setLanguage } = useLanguage()
  const [profile, setProfile] = useState<ProfileData | null>(null)
  const [partner, setPartner] = useState<Partner>({ name: '', email: '' })
  const [lmp, setLmp] = useState<Date | null>(null)
  const [isPartnerView, setIsPartnerView] = useState(false)
  const [connectedMomName, setConnectedMomName] = useState<string | null>(null)
  const [access, setAccess] = useState<PartnerAccess>('none')
  const [previous, setPrevious] = useState(lastSeenPrevious)
  const [avatarUploading, setAvatarUploading] = useState(false)
  const [inviting, setInviting] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [showFruit, setShowFruit] = useState(true)
  const [photoBackup, setPhotoBackup] = useState(false)
  const [photoBackupBusy, setPhotoBackupBusy] = useState(false)
  const [widget, setWidget] = useState<WidgetSettings | null>(null)

  useFocusEffect(useCallback(() => {
    let cancelled = false
    if (widgetSupported) loadWidgetSettings().then(settings => { if (!cancelled) setWidget(settings) })
    const showPhotoBackup = () => notePhotoBackupOn().then(on => { if (!cancelled) setPhotoBackup(on) })
    showPhotoBackup()
    syncNotePhotos().then(showPhotoBackup, () => {})
    loadShowFruit().then(show => { if (!cancelled) setShowFruit(show) })
    loadPrevious().then(all => { if (!cancelled) setPrevious(all) }, () => {})
    // What can't be read stays as it was, so the page still opens offline.
    const orNull = <T,>(load: Promise<T>) => load.catch(() => null)
    Promise.all([orNull(loadProfile()), orNull(loadPartner()), loadLMP(), currentRole(), orNull(partnerAccess())]).then(([p, contact, lmpDate, role, partnerCan]) => {
      if (cancelled) return
      setProfile(shown => p ?? shown ?? EMPTY_PROFILE)
      if (contact) setPartner(contact)
      setLmp(lmpDate)
      if (partnerCan) setAccess(partnerCan)
      setIsPartnerView(role === 'partner')
      if (role === 'partner') loadConnectedMomName().then(name => { if (!cancelled) setConnectedMomName(name) })
    })
    return () => { cancelled = true }
  }, []))

  function changeWidget(change: Partial<WidgetSettings>) {
    if (!widget) return
    const next = { ...widget, ...change }
    setWidget(next)
    saveWidgetSettings(next)
  }

  async function changePhotoBackup(on: boolean) {
    setPhotoBackupBusy(true)
    try {
      await setNotePhotoBackup(on)
    } catch {
      showAlert(t('error'), t(!on ? 'photoBackupOffError' : (await notePhotoBackupOn()) ? 'photoBackupOnError' : 'saveError'))
    }
    setPhotoBackup(await notePhotoBackupOn())
    setPhotoBackupBusy(false)
  }

  function confirmPhotoBackup(on: boolean) {
    Alert.alert(t(on ? 'photoBackupOnTitle' : 'photoBackupOffTitle'), t(on ? 'photoBackupOnBody' : 'photoBackupOffBody'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t(on ? 'turnOn' : 'turnOff'), onPress: () => changePhotoBackup(on) },
    ])
  }

  async function invitePartner() {
    setInviting(true)
    const invite = await createInvite(partner.email.trim())
    setInviting(false)
    if (!invite) {
      showAlert(t('error'), t('inviteError'))
      return
    }
    const message = t('inviteMessage', { code: invite.code })
    if (Platform.OS === 'web') {
      window.prompt(t('inviteMessageWebPrompt'), message)
      return
    }
    await Share.share({ message })
  }

  async function pickAvatar() {
    if (!profile) return
    setAvatarUploading(true)
    const result = await uploadAvatar()
    setAvatarUploading(false)
    if (result.ok && result.avatar) {
      setProfile({ ...profile, avatar: result.avatar })
      await setCachedAvatar(result.avatar)
    } else if (result.message) {
      showAlert(t('error'), result.message)
    }
  }

  async function downloadMyData() {
    setExporting(true)
    const result = await exportMyData()
    setExporting(false)
    if (!result.ok) showAlert(t('error'), t('exportDataError'))
  }

  async function deleteAccount() {
    setDeleting(true)
    // Stored files don't go with the account, and can't be reached after it.
    const failure = await deletePhotoBackup().then(() => deleteAvatars()).then(async () => (await supabase.rpc('delete_my_account')).error, error => error)
    if (failure) {
      setDeleting(false)
      showAlert(t('error'), failure.message)
      return
    }
    await Promise.all([clearContractionData(), clearShare(), clearBumpPhotos(), clearNotePhotos()])
    await supabase.auth.signOut()
    clearWidget()
    clearProfileCache()
    await Promise.all([
      clearCarePlanData(),
      clearBrainDumpData(),
      clearPartnerData(),
      clearBirthPrefsData(),
      clearMomContactData(),
      AsyncStorage.removeItem(DEV_BYPASS_KEY),
    ])
    router.replace('/(auth)/login')
  }

  function confirmDeleteAccount() {
    if (Platform.OS === 'web') {
      if (window.confirm(t('deleteAccountConfirmWeb'))) deleteAccount()
    } else {
      Alert.alert(t('deleteAccountTitle'), t('deleteAccountConfirm'), [
        { text: t('cancel'), style: 'cancel' },
        { text: t('deleteAccountTitle'), style: 'destructive', onPress: deleteAccount },
      ])
    }
  }

  function signOut() {
    const doSignOut = async () => {
      if (!await tryChange(logOut().then(() => true))) return
      clearWidget()
      clearProfileCache()
      await Promise.all([
        clearCarePlanData(),
        clearBrainDumpData(),
        clearPartnerData(),
        clearBirthPrefsData(),
        clearMomContactData(),
        AsyncStorage.removeItem(DEV_BYPASS_KEY),
      ])
      router.replace('/(auth)/login')
    }
    if (Platform.OS === 'web') {
      if (window.confirm(t('signOutConfirmWeb'))) doSignOut()
    } else {
      Alert.alert(t('signOutTitle'), t('signOutConfirm'), [
        { text: t('cancel'), style: 'cancel' },
        { text: t('signOutTitle'), style: 'destructive', onPress: doSignOut },
      ])
    }
  }

  const updatesOn = updates === 'on'
  const canResume = !!lmp && gestationalAge(lmp, today).weeks <= LAST_WEEK
  const week = lmp && updatesOn && t('week', gestationalAge(lmp, today))
  const canInvite = access === 'none' && isValidEmail(partner.email)
  const partnerSub = access === 'connected' ? t('partnerOnApp')
    : access === 'waiting' ? tPregnancies('partnerWaiting')
    : canInvite ? t('partnerNotYet')
    : t(partner.name || partner.email ? 'partnerNeedsEmail' : 'partnerAddSub')

  return (
    <SettingsScreen title={t('title')} onBack={() => goBack(router, '/(tabs)')}>
      {profile && (
        <>
          <View style={[styles.heartLine, mirrorStyles && styles.heartLineRTL]} pointerEvents="none"><HeartLine width={112} /></View>

          <View style={styles.hero}>
            <View>
              <View style={styles.avatar}>
                {profile.avatar
                  ? <Image source={profile.avatar} style={styles.avatarImage} />
                  : updatesOn ? <BabyMark size={74} /> : <Ionicons name="person-outline" size={34} color={colors.textMuted} />}
              </View>
              <TouchableOpacity
                style={[styles.cameraBtn, mirrorStyles && styles.cameraBtnRTL]}
                activeOpacity={0.8}
                onPress={pickAvatar}
                disabled={avatarUploading}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t('changePhoto')}
              >
                {avatarUploading
                  ? <ActivityIndicator size="small" color={colors.textPrimary} />
                  : <PenIcon name="camera" size={18} />}
              </TouchableOpacity>
            </View>
            <TouchableOpacity style={styles.heroText} onPress={() => router.push('/edit-profile')} activeOpacity={0.6} accessibilityRole="button">
              <Text style={styles.name} numberOfLines={2}>{profile.full_name || t('addYourName')}</Text>
              <View style={styles.handleRow}>
                {!!profile.username && <Text style={styles.handle}>@{profile.username}</Text>}
                {!!profile.username && !isPartnerView && !!week && <Text style={styles.handle}>·</Text>}
                {!isPartnerView && !!week && <Text style={styles.handle}>{week}</Text>}
              </View>
              <Text style={styles.edit}>{t('editDetails')}</Text>
            </TouchableOpacity>
          </View>

          {isPartnerView ? (
            <Section title={t('connectedTo')}>
              <Row icon="heart" title={connectedMomName ?? t('connectedToUnknown')} sub={week || undefined} />
            </Section>
          ) : (
            <>
              <Section title={updatesOn ? t('yourPregnancy') : undefined}>
                <Row icon="calendar" title={t('lastPeriod')} sub={lmp ? formatDate(lmp) : t('lastPeriodNotSet')} onPress={() => router.push('/change-lmp')} />
                {bumpPhotosSupported && <Row icon="camera" title={t('bumpPhotos')} sub={t('bumpPhotosSub')} onPress={() => router.push('/bump-photos')} />}
                {updatesOn && <Row icon="pause" title={tUpdates('stopRow')} sub={tUpdates('stopRowSub')} onPress={() => router.push('/stop-updates')} />}
                {updates === 'stopped' && canResume && <Row icon="replay" title={tUpdates('resume')} sub={tUpdates('resumeSub')} onPress={() => tryChange(resumeUpdates())} action />}
                {updates && !updatesOn && <Row icon="sprig" title={tPregnancies('start')} sub={tPregnancies('startSub')} onPress={() => router.push('/start-pregnancy')} />}
                {previous.length === 1 && <Row icon="folder" title={tPregnancies('previous')} sub={tPregnancies('started', { date: monthAndYear(previous[0].lmp) })} onPress={() => router.push({ pathname: '/previous-pregnancy', params: { id: previous[0].id } })} />}
                {previous.length > 1 && <Row icon="folder" title={tPregnancies('previousMany')} sub={String(previous.length)} onPress={() => router.push('/previous-pregnancies')} />}
              </Section>
              <Section title={t('yourPartner')}>
                <Row
                  icon="heart"
                  title={partner.name || partner.email || t('partnerAdd')}
                  sub={partnerSub}
                  onPress={() => router.push('/edit-partner')}
                  end={canInvite && (
                    <TouchableOpacity style={styles.inviteBtn} onPress={invitePartner} disabled={inviting} accessibilityRole="button">
                      {inviting
                        ? <ActivityIndicator color={colors.accentText} size="small" />
                        : <Text style={styles.inviteBtnText}>{t('invitePartner')}</Text>}
                    </TouchableOpacity>
                  )}
                />
              </Section>
            </>
          )}

          <Section title={t('app')}>
            {remindersSupported && updates !== 'stopped' && <Row icon="bell" title={t('reminders')} sub={t('remindersSub')} onPress={() => router.push('/reminders')} />}
            {updatesOn && <Row
              icon="strawberry"
              title={tFruit('setting')}
              sub={tFruit('settingSub')}
              end={
                <Switch
                  value={showFruit}
                  onValueChange={show => { setShowFruit(show); saveShowFruit(show) }}
                  trackColor={{ true: colors.lavenderDeep, false: colors.border }}
                  accessibilityLabel={tFruit('setting')}
                />
              }
            />}
            {notePhotosSupported && !isPartnerView && (
              <Row
                icon="camera"
                title={t('photoBackup')}
                sub={t(photoBackup ? 'photoBackupOnSub' : 'photoBackupOffSub')}
                end={photoBackupBusy
                  ? <ActivityIndicator color={colors.textSecondary} size="small" />
                  : (
                    <Switch
                      value={photoBackup}
                      onValueChange={confirmPhotoBackup}
                      trackColor={{ true: colors.lavenderDeep, false: colors.border }}
                      accessibilityLabel={t('photoBackup')}
                    />
                  )}
              />
            )}
            <Row
              icon="globe"
              title={t('language')}
              end={
                <Segments
                  value={language}
                  options={[['en', t('languageEnglish')], ['he', t('languageHebrew')]] as [Language, string][]}
                  onChange={setLanguage}
                />
              }
            />
          </Section>

          {widget && updatesOn && (
            <Section title={tWidget('section')}>
              <Row icon="home" title={tWidget('add')} sub={tWidget(Platform.OS === 'android' ? 'addSubAndroid' : 'addSub')} />
              <Row
                icon="heart"
                title={tWidget('picture')}
                end={
                  <Segments
                    value={widget.picture}
                    options={[['foot', tWidget('pictureFoot')], ['fruit', tWidget('pictureFruit')]] as [WidgetSettings['picture'], string][]}
                    onChange={picture => changeWidget({ picture })}
                  />
                }
              />
              <Row
                icon="calendar"
                title={tWidget('appointment')}
                sub={tWidget('appointmentSub')}
                end={
                  <Switch
                    value={widget.appointment}
                    onValueChange={appointment => changeWidget({ appointment })}
                    trackColor={{ true: colors.lavenderDeep, false: colors.border }}
                    accessibilityLabel={tWidget('appointment')}
                  />
                }
              />
            </Section>
          )}

          <Section title={t('account')}>
            <Row icon="lock" title={t('changePassword')} onPress={() => router.push('/change-password')} />
            <Row icon="download" title={t('downloadMyData')} onPress={downloadMyData} busy={exporting} action />
            <Row icon="info" title={t('aboutAndLegal')} onPress={() => router.push('/legal')} />
            <Row icon="bulb" title={tSupport('report')} sub={tSupport('reportSub')} onPress={reportProblem} />
            <Row icon="replay" title={t('viewOnboardingAgain')} onPress={() => router.push('/(auth)/onboarding?replay=1')} />
          </Section>

          <TouchableOpacity style={styles.logOut} onPress={signOut} activeOpacity={0.7} accessibilityRole="button">
            <Text style={styles.logOutText}>{t('logOut')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.delete} onPress={confirmDeleteAccount} activeOpacity={0.6} disabled={deleting} accessibilityRole="button">
            {deleting
              ? <ActivityIndicator color={colors.urgent} size="small" />
              : <Text style={styles.deleteText}>{t('deleteAccount')}</Text>}
          </TouchableOpacity>
        </>
      )}
    </SettingsScreen>
  )
}

const styles = StyleSheet.create({
  heartLine:    { position: 'absolute', top: 0, right: 0 },
  heartLineRTL: { right: 'auto', left: 0 },

  hero:         { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 34, marginBottom: 26, paddingHorizontal: 4 },
  avatar:       { width: 80, height: 80, borderRadius: 40, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarImage:  { width: 80, height: 80 },
  cameraBtn:    { position: 'absolute', bottom: -2, right: -4, width: 30, height: 30, borderRadius: 15, backgroundColor: colors.peach, alignItems: 'center', justifyContent: 'center' },
  cameraBtnRTL: { right: 'auto', left: -4 },
  heroText:     { flex: 1 },
  name:         { fontFamily: fonts.headlineBold, fontSize: 21, lineHeight: 28, color: colors.textPrimary },
  handleRow:    { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 1 },
  handle:       { fontSize: 13, color: colors.textMuted },
  edit:         { fontSize: 13.5, fontWeight: '600', color: colors.accentText, marginTop: 6 },

  inviteBtn:     { minHeight: 40, justifyContent: 'center', paddingHorizontal: 13, borderRadius: radius.md, backgroundColor: colors.peach },
  inviteBtnText: { fontSize: 12.5, fontWeight: '600', color: colors.accentText },

  logOut:     { minHeight: 50, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  logOutText: { fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  delete:     { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  deleteText: { fontSize: 13.5, color: colors.urgent },
})

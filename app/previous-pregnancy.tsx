import { useEffect, useState } from 'react'
import { ActivityIndicator, Alert, Platform, StyleSheet, TouchableOpacity } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { PlainPage } from '../components/PlainPage'
import { Row, Section } from '../components/Settings'
import { Text } from '../components/Text'
import { loadBumpPhotos } from '../lib/bumpPhotos'
import { goBack } from '../lib/navigation'
import { deletePrevious, monthAndYear } from '../lib/previousPregnancies'
import { tryChange } from '../lib/saving'
import { colors } from '../lib/theme'
import { usePrevious } from '../lib/usePrevious'

export default function PreviousPregnancyScreen() {
  const router = useRouter()
  const { t } = useTranslation('pregnancies')
  const { t: tCommon } = useTranslation('common')
  const { t: tProfile } = useTranslation('profile')
  const { id } = useLocalSearchParams<{ id: string }>()
  const { previous, partnerName } = usePrevious()
  const [hasPhotos, setHasPhotos] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const pregnancy = previous?.find(p => p.id === id)
  const name = partnerName || t('partner')
  const leave = () => goBack(router, '/profile')

  useEffect(() => { loadBumpPhotos(id).then(photos => setHasPhotos(photos.length > 0)) }, [id])

  async function remove() {
    setDeleting(true)
    const removed = await tryChange(deletePrevious(id).then(() => true))
    setDeleting(false)
    if (removed) leave()
  }

  function confirmRemove() {
    const body = t('deleteBody') + (pregnancy?.partnerCanSee ? `\n\n${t('deletePartner', { name })}` : '')
    if (Platform.OS === 'web') {
      if (window.confirm(`${t('deleteTitle')}\n\n${body}`)) remove()
      return
    }
    Alert.alert(t('deleteTitle'), body, [
      { text: tCommon('cancel'), style: 'cancel' },
      { text: t('delete'), style: 'destructive', onPress: remove },
    ])
  }

  if (!pregnancy) return <PlainPage title={t('previous')} onBack={leave}>{null}</PlainPage>

  const open = (kind: 'notes' | 'cravings' | 'appointments' | 'preferences') => () => router.push({ pathname: '/previous-items', params: { id, kind } })
  const { notes, cravings, appointments, hasPreferences } = pregnancy
  const empty = !notes && !cravings && !appointments && !hasPreferences && !hasPhotos

  return (
    <PlainPage
      title={t('previous')}
      sub={`${t('started', { date: monthAndYear(pregnancy.lmp) })}. ${pregnancy.partnerCanSee ? `${t('partnerStillSees', { name })}.` : t('onlyYou')}`}
      onBack={leave}
    >
      {empty ? <Text style={styles.empty}>{t('nothing')}</Text> : (
        <Section>
          {notes > 0 && <Row icon="brain" title={t('notes')} sub={String(notes)} onPress={open('notes')} />}
          {cravings > 0 && <Row icon="heart" title={t('cravings')} sub={String(cravings)} onPress={open('cravings')} />}
          {appointments > 0 && <Row icon="calendar" title={t('appointments')} sub={String(appointments)} onPress={open('appointments')} />}
          {hasPreferences && <Row icon="check" title={t('preferences')} onPress={open('preferences')} />}
          {hasPhotos && <Row icon="camera" title={tProfile('bumpPhotos')} sub={t('onlyThisPhone')} onPress={() => router.push({ pathname: '/bump-photos', params: { previous: id } })} />}
        </Section>
      )}
      <TouchableOpacity style={styles.delete} onPress={confirmRemove} disabled={deleting} activeOpacity={0.6} accessibilityRole="button">
        {deleting ? <ActivityIndicator color={colors.urgent} size="small" /> : <Text style={styles.deleteText}>{t('deleteThis')}</Text>}
      </TouchableOpacity>
    </PlainPage>
  )
}

const styles = StyleSheet.create({
  empty:      { fontSize: 15, lineHeight: 22, color: colors.textMuted, marginBottom: 22 },
  delete:     { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  deleteText: { fontSize: 15, color: colors.urgent },
})

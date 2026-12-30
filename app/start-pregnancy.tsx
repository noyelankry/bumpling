import { useEffect, useState } from 'react'
import { StyleSheet, Switch, TouchableOpacity } from 'react-native'
import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { PlainPage } from '../components/PlainPage'
import { Row, Section } from '../components/Settings'
import { Text } from '../components/Text'
import { currentRole } from '../lib/carePlan'
import { goBack } from '../lib/navigation'
import { EMPTY_PARTNER, loadPartner } from '../lib/partner'
import { partnerAccess } from '../lib/partnerInvite'
import { colors, radius } from '../lib/theme'
import { useUpdates } from '../lib/updates'

export default function StartPregnancyScreen() {
  const router = useRouter()
  const { t } = useTranslation('pregnancies')
  const { t: tProfile } = useTranslation('profile')
  const updates = useUpdates()
  const [partner, setPartner] = useState<string | null>(null)
  const [share, setShare] = useState(false)
  const leave = () => goBack(router, '/profile')

  useEffect(() => {
    currentRole().then(role => { if (role === 'partner') router.replace('/(tabs)') })
    Promise.all([loadPartner().catch(() => EMPTY_PARTNER), partnerAccess().catch(() => 'none')]).then(([{ name }, access]) => {
      if (access !== 'none') setPartner(name.trim().split(/\s+/)[0] || t('partner'))
    })
  }, [])

  // Only offered while updates are off.
  useEffect(() => { if (updates === 'on') router.replace('/profile') }, [updates])

  const shareTitle = t('shareNow', { name: partner })

  return (
    <PlainPage
      title={t('start')}
      sub={t('startBody')}
      onBack={leave}
      footer={
        <>
          <TouchableOpacity style={styles.next} onPress={() => router.push({ pathname: '/new-pregnancy-date', params: { share: share ? '1' : '0' } })} activeOpacity={0.85} accessibilityRole="button">
            <Text style={styles.nextText}>{t('chooseDate')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.notNow} onPress={leave} accessibilityRole="button">
            <Text style={styles.notNowText}>{t('notNow')}</Text>
          </TouchableOpacity>
        </>
      }
    >
      <Section title={t('fresh')}>
        <Row icon="calendar" title={t('freshPlan')} />
        <Row icon="heart" title={t('preferences')} />
        <Row icon="brain" title={t('freshNotes')} />
      </Section>
      {partner !== null && (
        <Section title={tProfile('yourPartner')}>
          <Row
            icon="heart"
            title={shareTitle}
            sub={t('shareNowSub')}
            end={
              <Switch
                value={share}
                onValueChange={setShare}
                trackColor={{ true: colors.lavenderDeep, false: colors.border }}
                accessibilityLabel={shareTitle}
              />
            }
          />
        </Section>
      )}
    </PlainPage>
  )
}

const styles = StyleSheet.create({
  next:       { minHeight: 52, borderRadius: radius.pill, backgroundColor: colors.textPrimary, alignItems: 'center', justifyContent: 'center' },
  nextText:   { color: '#fff', fontSize: 16, fontWeight: '700' },
  notNow:     { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  notNowText: { color: colors.textPrimary, fontSize: 16, fontWeight: '700' },
})

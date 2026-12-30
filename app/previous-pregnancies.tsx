import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { PlainPage } from '../components/PlainPage'
import { Row, Section } from '../components/Settings'
import { goBack } from '../lib/navigation'
import { monthAndYear } from '../lib/previousPregnancies'
import { usePrevious } from '../lib/usePrevious'

export default function PreviousPregnanciesScreen() {
  const router = useRouter()
  const { t } = useTranslation('pregnancies')
  const { previous, partnerName } = usePrevious()

  return (
    <PlainPage
      title={t('previousMany')}
      sub={previous?.length && !previous.some(p => p.partnerCanSee) ? t('onlyYouMany') : undefined}
      onBack={() => goBack(router, '/profile')}
    >
      {!!previous?.length && (
        <Section>
          {previous.map(p => (
            <Row
              key={p.id}
              icon="folder"
              title={t('started', { date: monthAndYear(p.lmp) })}
              sub={p.partnerCanSee ? t('partnerStillSees', { name: partnerName || t('partner') }) : undefined}
              onPress={() => router.push({ pathname: '/previous-pregnancy', params: { id: p.id } })}
            />
          ))}
        </Section>
      )}
    </PlainPage>
  )
}

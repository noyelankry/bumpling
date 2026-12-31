import { useTranslation } from 'react-i18next'
import { LegalPage } from '../components/LegalPage'

export default function PrivacyPolicyScreen() {
  const { t } = useTranslation('legal')
  return <LegalPage title={t('privacyPolicy')} version={t('privacyVersion')} body={t('privacyPolicyBody')} />
}

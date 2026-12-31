import { useTranslation } from 'react-i18next'
import { LegalPage } from '../components/LegalPage'

export default function TermsOfServiceScreen() {
  const { t } = useTranslation('legal')
  return <LegalPage title={t('termsOfService')} body={t('termsOfServiceBody')} />
}

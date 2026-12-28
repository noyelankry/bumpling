import { Tabs } from 'expo-router'
import { useTranslation } from 'react-i18next'
import TabBar from '../../components/TabBar'

export default function TabLayout() {
  const { t } = useTranslation('tabs')

  return (
    <Tabs tabBar={props => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" options={{ title: t('today') }} />
      <Tabs.Screen name="plan" options={{ title: t('plan') }} />
      <Tabs.Screen name="brain-dump" options={{ title: t('brainDump') }} />
      <Tabs.Screen name="cravings" options={{ title: t('cravings') }} />
    </Tabs>
  )
}

import { View, StyleSheet, TouchableOpacity } from 'react-native'
import { Text } from './Text'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs'
import { colors } from '../lib/theme'

type IoniconsName = React.ComponentProps<typeof Ionicons>['name']

const ICON: Record<string, { name: IoniconsName; color: string }> = {
  index: { name: 'home-outline', color: colors.primary },
  plan: { name: 'calendar-outline', color: colors.textPrimary },
  'brain-dump': { name: 'bulb-outline', color: colors.moodOkay },
}

const BUBBLE = 46

export default function TabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets()
  const activeKey = state.routes[state.index].key

  const goTo = (routeKey: string, routeName: string) => {
    const event = navigation.emit({ type: 'tabPress', target: routeKey, canPreventDefault: true })
    if (!event.defaultPrevented) navigation.navigate(routeName)
  }

  return (
    <View style={[styles.root, { paddingBottom: insets.bottom + 20 }]}>
      {state.routes.map(route => {
        const icon = ICON[route.name] ?? ICON.index
        const label = descriptors[route.key].options.title ?? route.name
        const focused = route.key === activeKey
        return (
          <TouchableOpacity
            key={route.key}
            style={styles.tab}
            activeOpacity={0.8}
            onPress={() => goTo(route.key, route.name)}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: focused }}
          >
            <View style={[styles.bubble, focused && { backgroundColor: icon.color, borderColor: icon.color }]}>
              <Ionicons name={icon.name} size={17} color={focused ? '#fff' : icon.color} />
            </View>
            <Text style={[styles.label, focused && { color: icon.color, fontWeight: '700' }]}>{label}</Text>
          </TouchableOpacity>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  root:   { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-start', gap: 8, paddingTop: 10, backgroundColor: colors.background },
  tab:    { width: BUBBLE + 20, alignItems: 'center' },
  bubble: {
    width: BUBBLE, height: BUBBLE, borderRadius: BUBBLE / 2,
    backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: colors.border,
    shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 5, shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  label: { marginTop: 4, fontSize: 10, fontWeight: '600', color: colors.textPrimary, textAlign: 'center' },
})

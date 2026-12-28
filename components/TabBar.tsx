import { View, StyleSheet, TouchableOpacity } from 'react-native'
import { Text } from './Text'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs'
import { colors } from '../lib/theme'

type IoniconsName = React.ComponentProps<typeof Ionicons>['name']

const ICON: Record<string, IoniconsName> = {
  index: 'home-outline',
  plan: 'calendar-outline',
  'brain-dump': 'bulb-outline',
  cravings: 'heart-outline',
}

export default function TabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets()
  const activeKey = state.routes[state.index].key

  const goTo = (routeKey: string, routeName: string) => {
    const event = navigation.emit({ type: 'tabPress', target: routeKey, canPreventDefault: true })
    if (!event.defaultPrevented) navigation.navigate(routeName)
  }

  return (
    <View style={[styles.root, { paddingBottom: Math.max(insets.bottom, 12) + 4 }]}>
      {state.routes.map(route => {
        const label = descriptors[route.key].options.title ?? route.name
        const focused = route.key === activeKey
        const color = focused ? colors.accentText : colors.textMuted
        return (
          <TouchableOpacity
            key={route.key}
            style={styles.tab}
            activeOpacity={0.7}
            onPress={() => goTo(route.key, route.name)}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: focused }}
          >
            <View style={[styles.bubble, focused && styles.bubbleActive]}>
              <Ionicons name={ICON[route.name] ?? ICON.index} size={22} color={color} />
            </View>
            <Text style={[styles.label, { color }]} numberOfLines={1}>{label}</Text>
          </TouchableOpacity>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  root:   { flexDirection: 'row', paddingTop: 8, paddingHorizontal: 8, backgroundColor: colors.background },
  tab:    { flex: 1, alignItems: 'center' },
  bubble: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  bubbleActive: { backgroundColor: colors.peach },
  label:  { marginTop: 2, fontSize: 11.5, fontWeight: '500', textAlign: 'center' },
})

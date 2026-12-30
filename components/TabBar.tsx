import { View, StyleSheet, TouchableOpacity } from 'react-native'
import { Text } from './Text'
import { MarkerScribble, PenIcon, type PenIconName } from './PenIcon'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs'
import { colors } from '../lib/theme'

const ICON: Record<string, PenIconName> = {
  index: 'home',
  plan: 'calendar',
  'brain-dump': 'brain',
  cravings: 'heart',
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
            <View style={styles.icon}>
              <View style={styles.marker}><MarkerScribble shown={focused} /></View>
              <View style={styles.onTop}><PenIcon name={ICON[route.name] ?? 'home'} size={26} color={color} /></View>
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
  icon:   { width: 58, height: 44, alignItems: 'center', justifyContent: 'center' },
  onTop:  { zIndex: 1 },
  marker: { position: 'absolute', top: 0, left: 0 },
  label:  { marginTop: 2, fontSize: 11.5, fontWeight: '500', textAlign: 'center' },
})

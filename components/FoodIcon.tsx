import Svg, { Path } from 'react-native-svg'
import { Ionicons } from '@expo/vector-icons'
import { colors } from '../lib/theme'
import type { ComposerIconName } from '../lib/cravings'

// Drawn to match the weight of the Ionicons outlines beside them.
const PATHS: Partial<Record<ComposerIconName, string>> = {
  donut: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18Z M12 9.2a2.8 2.8 0 1 0 0 5.6a2.8 2.8 0 1 0 0-5.6Z M7 8.2l1 1 M12 5.6h1.3 M17 9.4l.6-1.2 M17.6 14l1 .8 M12.6 18.2l1.2-.5 M6 13.4l.2 1.3 M8.6 17.2l.9.8',
  strawberry: 'M12 7.2C8.6 5.4 4.6 7 4.6 11c0 4.4 4.4 10 7.4 10s7.4-5.6 7.4-10c0-4-4-5.6-7.4-3.8Z M12 7.2V3 M12 7.2C10.6 5 8.6 4.2 6.8 4.6 M12 7.2c1.4-2.2 3.4-3 5.2-2.6 M8.6 11.2v.8 M12 12.6v.8 M15.4 11.2v.8 M10.2 16v.8 M13.8 16v.8',
  pickle: 'M15.2 3.6c3-1.4 6.4 2 5 5C17.800 14 14 17.800 8.800 20.200c-3.200 1.400-6.400-1.800-5-5C6.200 10 10 6.200 15.200 3.600Z M16.200 7.600h.1 M12.600 9.400h.1 M14.800 11.600h.1 M9.200 12.600h.1 M11.400 14.800h.1 M7 16.600h.1',
  chocolate: 'M7 3h10a1.500 1.500 0 0 1 1.500 1.500v15A1.500 1.500 0 0 1 17 21H7a1.500 1.500 0 0 1-1.500-1.500v-15A1.500 1.500 0 0 1 7 3Z M12 3v18 M5.500 9h13 M5.500 15h13',
  fries: 'M5 10.500c2 2.200 12 2.200 14 0L17.500 21h-11Z M6.800 11.500V5h2.600v7 M9.400 6V3H12v9.200 M12 4.500h2.600V12 M14.600 6.500h2.600v5',
  sushi: 'M12 5c-5 0-8.500 1.800-8.500 4v6c0 2.200 3.500 4 8.500 4s8.500-1.800 8.500-4V9c0-2.200-3.500-4-8.500-4Z M3.500 9c0 2.200 3.500 4 8.500 4s8.500-1.800 8.500-4 M12 7.400c-2 0-3.400.7-3.400 1.600s1.400 1.600 3.400 1.600s3.400-.7 3.400-1.600s-1.400-1.600-3.400-1.600Z',
  croissant: 'M2.800 17.500C2.300 10.500 6.200 5.500 12 5.500s9.700 5 9.200 12c-.1 1.300-1.600 1.700-2.400.7C17 15.800 14.800 14.500 12 14.500s-5 1.300-6.800 3.700c-.8 1-2.300.6-2.400-.7Z M9.400 5.900l.8 8.700 M14.600 5.900l-.8 8.700 M5.200 9l2.200 6.700 M18.800 9l-2.200 6.700',
  watermelon: 'M2.500 8.500h19a9.500 9.500 0 0 1-19 0Z M5.500 8.500a6.500 6.500 0 0 0 13 0 M9.300 11v.8 M12 12v.8 M14.700 11v.8',
  noodles: 'M3 12h18a9 9 0 0 1-5.500 8.300h-7A9 9 0 0 1 3 12Z M7 12V5.500 M10 12V5 M13 12V4.500 M4 6l16-2.800',
}

export function FoodIcon({ name, size = 26, color = colors.textPrimary }: { name: ComposerIconName; size?: number; color?: string }) {
  const path = PATHS[name]
  if (!path) {
    const icon = name === 'pizza' ? 'pizza-outline' : name === 'burger' ? 'fast-food-outline' : 'ice-cream-outline'
    return <Ionicons name={icon} size={size} color={color} />
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={path} stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  )
}

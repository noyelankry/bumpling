import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors, fonts, radius } from '../lib/theme'
import { parseTimeLabel, toTimeLabel } from '../lib/timeLabel'

type Props = { value: string; onChange: (time: string) => void; placeholder: string; clearLabel: string }

/** The browser's own time picker. */
export default function OptionalTimeField({ value, onChange, placeholder, clearLabel }: Props) {
  const time = parseTimeLabel(value)
  return (
    <View style={styles.field}>
      <Ionicons name="time-outline" size={18} color={colors.textSecondary} />
      <input
        type="time"
        aria-label={placeholder}
        value={time ? toTimeLabel(new Date(2026, 0, 1, time.hours, time.minutes)) : ''}
        onChange={e => onChange(e.target.value)}
        style={{ flex: 1, minWidth: 0, border: 0, background: 'transparent', padding: '14px 0', fontSize: 16, fontFamily: fonts.sans, color: time ? colors.textPrimary : colors.textSecondary }}
      />
      {!!value && (
        <TouchableOpacity onPress={() => onChange('')} hitSlop={12} accessibilityRole="button" accessibilityLabel={clearLabel}>
          <Ionicons name="close-circle" size={20} color={colors.neutralChipDeep} />
        </TouchableOpacity>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.xl, paddingHorizontal: 16 },
})

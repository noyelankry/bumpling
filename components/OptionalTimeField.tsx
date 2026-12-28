import { useState } from 'react'
import { Keyboard, Platform, StyleSheet, TouchableOpacity, View } from 'react-native'
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { Text } from './Text'
import { colors, radius, spacing } from '../lib/theme'
import { getDateLocale } from '../lib/i18n/dateLocale'
import { formatTimeLabel } from '../lib/pregnancy'
import { parseTimeLabel, toTimeLabel } from '../lib/timeLabel'

type Props = { value: string; onChange: (time: string) => void; placeholder: string; clearLabel: string }

/** A time that may be left empty. Older typed text that isn't a time stays until it's changed. */
export default function OptionalTimeField({ value, onChange, placeholder, clearLabel }: Props) {
  const { t } = useTranslation('common')
  const [draft, setDraft] = useState<Date | null>(null)

  function open() {
    Keyboard.dismiss()
    const time = parseTimeLabel(value) ?? { hours: 10, minutes: 0 }
    setDraft(new Date(2026, 0, 1, time.hours, time.minutes))
  }

  function handleChange(event: DateTimePickerEvent, selected?: Date) {
    if (Platform.OS === 'android') setDraft(null)
    if (event.type === 'dismissed' || !selected) return
    if (Platform.OS === 'ios') setDraft(selected)
    onChange(toTimeLabel(selected))
  }

  function done() {
    onChange(toTimeLabel(draft!))
    setDraft(null)
  }

  return (
    <View>
      <View style={styles.field}>
        <TouchableOpacity style={styles.open} onPress={open} activeOpacity={0.7} accessibilityRole="button">
          <Ionicons name="time-outline" size={18} color={colors.textSecondary} />
          <Text style={value ? styles.valueText : styles.placeholderText}>{value ? formatTimeLabel(value) : placeholder}</Text>
        </TouchableOpacity>
        {!!value && (
          <TouchableOpacity onPress={() => { onChange(''); setDraft(null) }} hitSlop={12} accessibilityRole="button" accessibilityLabel={clearLabel}>
            <Ionicons name="close-circle" size={20} color={colors.neutralChipDeep} />
          </TouchableOpacity>
        )}
      </View>

      {draft && (
        <View style={Platform.OS === 'ios' ? styles.iosPicker : undefined}>
          <DateTimePicker value={draft} mode="time" display={Platform.OS === 'ios' ? 'spinner' : 'default'} locale={getDateLocale()} themeVariant="light" onChange={handleChange} />
          {Platform.OS === 'ios' && (
            <TouchableOpacity style={styles.doneBtn} onPress={done} accessibilityRole="button">
              <Text style={styles.doneBtnText}>{t('done')}</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.xl, paddingHorizontal: 16 },
  open:  { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14 },
  valueText:       { fontSize: 16, color: colors.textPrimary, fontWeight: '600' },
  placeholderText: { fontSize: 16, color: colors.textSecondary },

  iosPicker:   { backgroundColor: colors.card, borderRadius: radius.md, marginTop: spacing.sm, overflow: 'hidden', alignItems: 'stretch' },
  doneBtn:     { alignItems: 'center', paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.border },
  doneBtnText: { color: colors.primary, fontWeight: '700', fontSize: 15 },
})

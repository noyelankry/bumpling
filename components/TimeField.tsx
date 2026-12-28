import { useState } from 'react'
import { Platform, StyleSheet, TouchableOpacity } from 'react-native'
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker'
import { Text } from './Text'
import { colors, radius } from '../lib/theme'
import { getDateLocale } from '../lib/i18n/dateLocale'

type Props = { value: string; onChange: (time: string) => void; label: string }

/** A "HH:MM" time: the system's compact picker on iOS, a dialog on Android. */
export default function TimeField({ value, onChange, label }: Props) {
  const [open, setOpen] = useState(false)
  const [hours, minutes] = value.split(':').map(Number)
  const date = new Date(2026, 0, 1, hours, minutes)

  function handleChange(event: DateTimePickerEvent, selected?: Date) {
    setOpen(false)
    if (event.type === 'dismissed' || !selected) return
    onChange([selected.getHours(), selected.getMinutes()].map(n => String(n).padStart(2, '0')).join(':'))
  }

  const picker = (display: 'compact' | 'default') => (
    <DateTimePicker value={date} mode="time" display={display} locale={getDateLocale()} themeVariant="light" accentColor={colors.primaryDark} onChange={handleChange} accessibilityLabel={label} />
  )
  if (Platform.OS === 'ios') return picker('compact')

  return (
    <>
      <TouchableOpacity style={styles.field} onPress={() => setOpen(true)} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={label}>
        <Text style={styles.value}>{date.toLocaleTimeString(getDateLocale(), { hour: 'numeric', minute: '2-digit' })}</Text>
      </TouchableOpacity>
      {open && picker('default')}
    </>
  )
}

const styles = StyleSheet.create({
  field: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: radius.sm, backgroundColor: colors.neutralChip },
  value: { fontSize: 16, color: colors.textPrimary },
})

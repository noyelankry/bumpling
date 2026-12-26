import { useCallback, useState } from 'react'
import { View, TextInput, TouchableOpacity, StyleSheet, ScrollView, KeyboardAvoidingView, Platform } from 'react-native'
import { Text } from '../components/Text'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useFocusEffect, useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { colors, spacing, radius, fonts } from '../lib/theme'
import { goBack } from '../lib/navigation'
import { showAlert } from '../lib/alert'
import { currentPregnancyId, currentRole, fromLocalDateString, toLocalDateString } from '../lib/carePlan'
import { getDateLocale } from '../lib/i18n/dateLocale'
import { useDirectionalIcon } from '../lib/i18n/useDirectionalIcon'
import { useLanguage } from '../lib/i18n/LanguageProvider'
import { currentUserId } from '../lib/session'
import { supabase } from '../lib/supabase'

type Reading = { date: string; weight: string; bloodPressure: string }

/** Optional weight and blood pressure log, one entry a day. The app shows the numbers and never interprets them. */
export default function VitalsScreen() {
  const router = useRouter()
  const { t } = useTranslation('vitals')
  const { t: tCommon } = useTranslation('common')
  const { back: backIcon } = useDirectionalIcon()
  const { isRTL } = useLanguage()
  const [readings, setReadings] = useState<Reading[]>([])
  const [weight, setWeight] = useState('')
  const [bloodPressure, setBloodPressure] = useState('')
  const [saving, setSaving] = useState(false)
  const today = toLocalDateString(new Date())
  const back = () => goBack(router, '/profile')

  useFocusEffect(useCallback(() => {
    currentRole().then(role => { if (role === 'partner') router.replace('/(tabs)') })
    load()
  }, []))

  async function load() {
    const { data, error } = await supabase.from('health_logs').select('log_date,weight,blood_pressure').order('log_date', { ascending: false })
    if (error) { showAlert(t('error'), t('loadFailed')); return }
    const all = data
      .map(row => ({ date: row.log_date as string, weight: row.weight ?? '', bloodPressure: row.blood_pressure ?? '' }))
      .filter(r => r.weight || r.bloodPressure)
    setReadings(all)
    const current = all.find(r => r.date === today)
    if (current) { setWeight(current.weight); setBloodPressure(current.bloodPressure) }
  }

  async function save() {
    setSaving(true)
    const userId = await currentUserId()
    // Only these columns, so an older check-in saved for the same day keeps its other details.
    const { error } = await supabase.from('health_logs').upsert({
      user_id: userId,
      pregnancy_id: await currentPregnancyId(),
      log_date: today,
      weight: weight.trim() || null,
      blood_pressure: bloodPressure.trim() || null,
      logged_at: new Date().toISOString(),
    }, { onConflict: 'user_id,log_date' })
    setSaving(false)
    if (error) showAlert(t('error'), t('saveFailed'))
    else load()
  }

  const saved = readings.find(r => r.date === today)
  const changed = weight.trim() !== (saved?.weight ?? '') || bloodPressure.trim() !== (saved?.bloodPressure ?? '')

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={back} hitSlop={8} accessibilityRole="button" accessibilityLabel={tCommon('back')}>
          <Ionicons name={backIcon} size={26} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('title')}</Text>
        <View style={{ width: 26 }} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          <Text style={styles.intro}>{t('intro')}</Text>
          <Text style={styles.sectionTitle}>{t('today')}</Text>
          <View style={styles.fields}>
            <View style={styles.field}>
              <Text style={styles.label}>{t('weight')}</Text>
              <TextInput style={[styles.input, isRTL && styles.inputRTL]} value={weight} onChangeText={setWeight} placeholder={t('weightPlaceholder')} placeholderTextColor={colors.textSecondary} accessibilityLabel={t('weight')} />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>{t('bloodPressure')}</Text>
              <TextInput style={[styles.input, isRTL && styles.inputRTL]} value={bloodPressure} onChangeText={setBloodPressure} placeholder={t('bloodPressurePlaceholder')} placeholderTextColor={colors.textSecondary} accessibilityLabel={t('bloodPressure')} />
            </View>
          </View>
          <TouchableOpacity style={[styles.save, (!changed || saving) && styles.disabled]} disabled={!changed || saving} onPress={save} accessibilityRole="button">
            <Text style={styles.saveText}>{t('save')}</Text>
          </TouchableOpacity>

          <Text style={styles.sectionTitle}>{t('history')}</Text>
          {readings.length === 0 && <Text style={styles.intro}>{t('empty')}</Text>}
          {readings.map(r => (
            <View key={r.date} style={styles.row}>
              <Text style={styles.rowDate}>{fromLocalDateString(r.date).toLocaleDateString(getDateLocale(), { day: 'numeric', month: 'short' })}</Text>
              <Text style={styles.rowValue}>{r.weight || '–'}</Text>
              <Text style={styles.rowValue}>{r.bloodPressure || '–'}</Text>
            </View>
          ))}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: colors.background },
  header:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  headerTitle: { fontFamily: fonts.headline, fontSize: 17, color: colors.textPrimary },
  scroll:      { paddingHorizontal: spacing.md, paddingBottom: spacing.lg },
  intro:        { fontSize: 14, lineHeight: 20, color: colors.textSecondary },
  sectionTitle: { fontFamily: fonts.headline, fontSize: 15, color: colors.textPrimary, marginTop: spacing.md, marginBottom: spacing.xs },
  fields:   { flexDirection: 'row', gap: spacing.sm },
  field:    { flex: 1, gap: 5 },
  label:    { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  input:    { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingHorizontal: 12, minHeight: 48, fontSize: 16, color: colors.textPrimary, textAlign: 'left' },
  inputRTL: { textAlign: 'right' },
  save:     { minHeight: 52, marginTop: spacing.sm, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.textPrimary },
  saveText: { fontSize: 15, fontWeight: '700', color: '#fff', textAlign: 'center' },
  disabled: { opacity: 0.4 },
  row:      { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 48, borderBottomWidth: 1, borderBottomColor: colors.border },
  rowDate:  { width: 76, fontSize: 14, color: colors.textSecondary },
  rowValue: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.textPrimary },
})

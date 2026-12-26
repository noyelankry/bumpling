import { useEffect, useState } from 'react'
import { View, TextInput, TouchableOpacity, StyleSheet, ScrollView, KeyboardAvoidingView, Platform } from 'react-native'
import { Text } from '../components/Text'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { colors, spacing, radius, fonts } from '../lib/theme'
import { goBack } from '../lib/navigation'
import { showAlert } from '../lib/alert'
import { useDirectionalIcon } from '../lib/i18n/useDirectionalIcon'
import { useLanguage } from '../lib/i18n/LanguageProvider'
import { loadContractionPlan, saveContractionPlan, type ContractionPlan, type Rule } from '../lib/contractions'

const DEFAULT_DOCTOR_RULE: Rule = { everyMin: 5, lastSec: 60, forMin: 60 }
const CONDITIONS = ['multiples', 'highRisk', 'previousCesarean'] as const

export default function ContractionPlanScreen() {
  const router = useRouter()
  const { t } = useTranslation('contractions')
  const { t: tCommon } = useTranslation('common')
  const { back: backIcon } = useDirectionalIcon()
  const { isRTL } = useLanguage()
  const [plan, setPlan] = useState<ContractionPlan | null>(null)

  useEffect(() => { loadContractionPlan().then(setPlan) }, [])

  const back = () => goBack(router, '/contractions')
  const update = (change: Partial<ContractionPlan>) => setPlan(p => p && { ...p, ...change })
  const rule = plan?.doctorRule
  const updateRule = (change: Partial<Rule>) => rule && update({ doctorRule: { ...rule, ...change } })

  async function save() {
    if (!plan) return
    try {
      await saveContractionPlan({ ...plan, wardPhone: plan.wardPhone.trim(), doctorNotes: plan.doctorNotes.trim() })
      back()
    } catch {
      showAlert(t('error'), t('plan.saveFailed'))
    }
  }

  const lengthLabel = (sec: number) => (sec === 0 ? t('plan.any') : sec === 60 ? t('minute') : t('seconds', { n: sec }))
  const spanLabel = (min: number) => t(min === 30 ? 'halfHour' : min === 60 ? 'hour' : 'twoHours')

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={back} hitSlop={8} accessibilityLabel={tCommon('back')}>
          <Ionicons name={backIcon} size={26} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('plan.title')}</Text>
        <View style={{ width: 26 }} />
      </View>

      {plan && (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
            <Text style={styles.subtitle}>{t('plan.subtitle')}</Text>

            <View style={styles.askCard}>
              <Text style={styles.askTitle}>{t('plan.askTitle')}</Text>
              {(['plan.ask1', 'plan.ask2', 'plan.ask3'] as const).map(key => <Text key={key} style={styles.askLine}>• {t(key)}</Text>)}
            </View>

            <Text style={styles.label}>{t('plan.phone')}</Text>
            <TextInput
              style={[styles.input, isRTL && styles.inputRTL]}
              value={plan.wardPhone}
              onChangeText={wardPhone => update({ wardPhone })}
              placeholder={t('plan.phonePlaceholder')}
              placeholderTextColor={colors.textSecondary}
              keyboardType="phone-pad"
              accessibilityLabel={t('plan.phone')}
            />
            <Text style={styles.note}>{t('plan.phoneNote')}</Text>

            <Text style={styles.label}>{t('plan.firstBirth')}</Text>
            <Chips
              options={[true, false]}
              selected={plan.firstBirth}
              label={value => t(value ? 'plan.yes' : 'plan.no')}
              onSelect={firstBirth => update({ firstBirth })}
            />

            <Text style={styles.label}>{t('plan.conditions')}</Text>
            {CONDITIONS.map(key => (
              <TouchableOpacity
                key={key}
                style={styles.checkRow}
                activeOpacity={0.7}
                onPress={() => update({ [key]: !plan[key] })}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: plan[key] }}
              >
                <Ionicons name={plan[key] ? 'checkbox' : 'square-outline'} size={24} color={plan[key] ? colors.primaryDark : colors.textSecondary} />
                <Text style={styles.checkText}>{t(`plan.${key}`)}</Text>
              </TouchableOpacity>
            ))}
            <Text style={styles.note}>{t('plan.conditionsNote')}</Text>

            <Text style={styles.label}>{t('plan.when')}</Text>
            <Chips
              options={[false, true]}
              selected={!!rule}
              label={value => t(value ? 'plan.doctor' : 'plan.general')}
              onSelect={value => update({ doctorRule: value ? rule ?? DEFAULT_DOCTOR_RULE : null })}
            />
            {rule && (
              <View style={styles.ruleCard}>
                <Text style={styles.ruleLabel}>{t('plan.every')}</Text>
                <Chips options={[3, 4, 5, 7, 10]} selected={rule.everyMin} label={String} onSelect={everyMin => updateRule({ everyMin })} />
                <Text style={styles.ruleLabel}>{t('plan.last')}</Text>
                <Chips options={[0, 30, 45, 60]} selected={rule.lastSec} label={lengthLabel} onSelect={lastSec => updateRule({ lastSec })} />
                <Text style={styles.ruleLabel}>{t('plan.for')}</Text>
                <Chips options={[30, 60, 120]} selected={rule.forMin} label={spanLabel} onSelect={forMin => updateRule({ forMin })} />
              </View>
            )}
            <Text style={styles.note}>{t('plan.pretermNote')}</Text>

            <Text style={styles.label}>{t('plan.notes')}</Text>
            <TextInput
              style={[styles.input, styles.notes, isRTL && styles.inputRTL]}
              value={plan.doctorNotes}
              onChangeText={doctorNotes => update({ doctorNotes })}
              placeholder={t('plan.notesPlaceholder')}
              placeholderTextColor={colors.textSecondary}
              multiline
              accessibilityLabel={t('plan.notes')}
            />

            <TouchableOpacity style={styles.saveBtn} activeOpacity={0.85} onPress={save}>
              <Text style={styles.saveText}>{tCommon('save')}</Text>
            </TouchableOpacity>
            <Text style={[styles.note, styles.centered]}>{t('plan.saved')}</Text>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  )
}

function Chips<T extends string | number | boolean>({ options, selected, label, onSelect }: {
  options: T[]
  selected: T | null
  label: (value: T) => string
  onSelect: (value: T) => void
}) {
  return (
    <View style={styles.chips}>
      {options.map(value => (
        <TouchableOpacity
          key={String(value)}
          style={[styles.chip, selected === value && styles.chipOn]}
          onPress={() => onSelect(value)}
          accessibilityRole="radio"
          accessibilityState={{ checked: selected === value }}
        >
          <Text style={[styles.chipText, selected === value && styles.chipTextOn]}>{label(value)}</Text>
        </TouchableOpacity>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: colors.background },
  header:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  headerTitle: { fontFamily: fonts.headline, fontSize: 17, color: colors.textPrimary },
  scroll:      { paddingHorizontal: spacing.md, paddingBottom: 56 },
  subtitle:    { fontSize: 14, color: colors.textSecondary, lineHeight: 20, marginBottom: spacing.sm },

  askCard:  { backgroundColor: colors.lavender, borderRadius: radius.lg, padding: 16, gap: 4 },
  askTitle: { fontFamily: fonts.headline, fontSize: 15, color: colors.textPrimary, marginBottom: 2 },
  askLine:  { fontSize: 14, color: colors.textPrimary, lineHeight: 20 },

  label:    { fontFamily: fonts.headline, fontSize: 15, color: colors.textPrimary, marginTop: 24, marginBottom: spacing.xs },
  note:     { fontSize: 12.5, color: colors.textSecondary, lineHeight: 18, marginTop: spacing.xs },
  centered: { textAlign: 'center' },
  input:    { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: 16, paddingVertical: 14, fontSize: 16, color: colors.textPrimary },
  inputRTL: { textAlign: 'right' },
  notes:    { minHeight: 96, textAlignVertical: 'top' },

  checkRow:  { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44 },
  checkText: { flex: 1, fontSize: 15, color: colors.textPrimary },

  chips:      { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip:       { minHeight: 44, minWidth: 48, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  chipOn:     { backgroundColor: colors.textPrimary, borderColor: colors.textPrimary },
  chipText:   { fontSize: 14, fontWeight: '600', color: colors.textPrimary },
  chipTextOn: { color: '#fff' },
  ruleCard:   { marginTop: spacing.sm, backgroundColor: colors.peach, borderRadius: radius.lg, padding: 16, gap: spacing.xs },
  ruleLabel:  { fontSize: 13, fontWeight: '700', color: colors.textPrimary, marginTop: 4 },

  saveBtn:  { backgroundColor: colors.textPrimary, borderRadius: radius.pill, paddingVertical: 16, alignItems: 'center', marginTop: spacing.md },
  saveText: { color: '#fff', fontSize: 16, fontWeight: '700' },
})

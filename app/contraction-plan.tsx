import { useEffect, useState } from 'react'
import { View, TouchableOpacity, StyleSheet, ScrollView, KeyboardAvoidingView, Platform } from 'react-native'
import { Text } from '../components/Text'
import { TextInput } from '../components/TextInput'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { colors, spacing, radius, fonts } from '../lib/theme'
import { goBack } from '../lib/navigation'
import { showAlert } from '../lib/alert'
import { useDirectionalIcon } from '../lib/i18n/useDirectionalIcon'
import { useLanguage } from '../lib/i18n/LanguageProvider'
import { loadContractionPlan, saveContractionPlan, type ContractionPlan } from '../lib/contractions'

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

  async function save() {
    if (!plan) return
    try {
      await saveContractionPlan({ wardPhone: plan.wardPhone.trim(), doctorNotes: plan.doctorNotes.trim() })
      back()
    } catch {
      showAlert(t('error'), t('plan.saveFailed'))
    }
  }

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

  saveBtn:  { backgroundColor: colors.textPrimary, borderRadius: radius.pill, paddingVertical: 16, alignItems: 'center', marginTop: spacing.md },
  saveText: { color: '#fff', fontSize: 16, fontWeight: '700' },
})

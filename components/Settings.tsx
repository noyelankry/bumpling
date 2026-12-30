// Building blocks shared by Profile and its edit pages.
import { Children, Fragment, type ReactNode } from 'react'
import { View, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator, type TextInputProps } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { Text } from './Text'
import { TextInput } from './TextInput'
import { PenIcon, type PenIconName } from './PenIcon'
import { colors, spacing, radius, fonts } from '../lib/theme'
import { useLanguage } from '../lib/i18n/LanguageProvider'
import { useDirectionalIcon } from '../lib/i18n/useDirectionalIcon'

export function SettingsScreen({ title, onBack, children }: { title: string; onBack: () => void; children: ReactNode }) {
  const { t } = useTranslation('common')
  const { mirrorStyles } = useLanguage()
  const { back } = useDirectionalIcon()
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={[styles.blob, mirrorStyles && styles.blobRTL]} pointerEvents="none" />
      <View style={styles.header}>
        <TouchableOpacity style={styles.headerSide} onPress={onBack} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('back')}>
          <Ionicons name={back} size={26} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} accessibilityRole="header">{title}</Text>
        <View style={styles.headerSide} />
      </View>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  )
}

export function Section({ title, children }: { title?: string; children: ReactNode }) {
  const rows = Children.toArray(children)
  return (
    <View style={styles.section}>
      {title && <Text style={styles.sectionTitle}>{title}</Text>}
      <View style={styles.card}>
        {rows.map((row, i) => (
          <Fragment key={i}>
            {i > 0 && <View style={styles.divider} />}
            {row}
          </Fragment>
        ))}
      </View>
    </View>
  )
}

/** `end` replaces the arrow and stays separately tappable. */
export function Row({ icon, title, sub, onPress, busy, action, end }: {
  icon: PenIconName
  title: string
  sub?: string
  onPress?: () => void
  busy?: boolean
  /** Does something here instead of opening a page, so it gets no arrow. */
  action?: boolean
  end?: ReactNode
}) {
  const { forward } = useDirectionalIcon()
  return (
    <View style={styles.row}>
      <TouchableOpacity
        style={styles.rowMain}
        onPress={onPress}
        disabled={!onPress || busy}
        activeOpacity={0.6}
        accessibilityRole={onPress ? 'button' : undefined}
      >
        <PenIcon name={icon} size={27} />
        <View style={styles.rowText}>
          <Text style={styles.rowTitle}>{title}</Text>
          {!!sub && <Text style={styles.rowSub}>{sub}</Text>}
        </View>
        {busy
          ? <ActivityIndicator color={colors.textSecondary} size="small" />
          : onPress && !action && !end && <Ionicons name={forward} size={16} color={colors.textSecondary} />}
      </TouchableOpacity>
      {end && <View>{end}</View>}
    </View>
  )
}

export function Segments<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (value: T) => void }) {
  return (
    <View style={styles.segments} accessibilityRole="radiogroup">
      {options.map(([option, label]) => (
        <TouchableOpacity
          key={option}
          style={[styles.segment, value === option && styles.segmentActive]}
          onPress={() => onChange(option)}
          activeOpacity={0.7}
          accessibilityRole="radio"
          accessibilityState={{ checked: value === option }}
        >
          <Text style={[styles.segmentText, value === option && styles.segmentTextActive]}>{label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  )
}

/** `ltr` is for phone numbers and usernames, which read left to right in Hebrew too. */
export function Field({ label, error, before, ltr, ...input }: TextInputProps & { label: string; error?: string | false; before?: ReactNode; ltr?: boolean }) {
  const { isRTL } = useLanguage()
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={[styles.fieldRow, ltr && isRTL && styles.fieldRowLTR]}>
        {before}
        <TextInput
          style={[styles.input, isRTL && !ltr && styles.inputRTL]}
          placeholderTextColor={colors.textSecondary}
          accessibilityLabel={label}
          {...input}
        />
      </View>
      {!!error && <Text style={styles.fieldError}>{error}</Text>}
    </View>
  )
}

export function SaveButton({ onPress, disabled, saving }: { onPress: () => void; disabled: boolean; saving: boolean }) {
  const { t } = useTranslation('common')
  return (
    <TouchableOpacity
      style={[styles.saveBtn, disabled && styles.saveBtnDisabled]}
      onPress={onPress}
      disabled={disabled || saving}
      accessibilityRole="button"
      accessibilityLabel={t('save')}
    >
      {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>{t('save')}</Text>}
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: colors.background, position: 'relative', overflow: 'hidden' },
  blob:   { position: 'absolute', top: -170, right: -150, width: 400, height: 400, borderRadius: 200, backgroundColor: colors.peach, opacity: 0.4 },
  blobRTL: { right: 'auto', left: -150 },
  scroll: { paddingHorizontal: 20, paddingTop: spacing.sm, paddingBottom: 48 },

  header:      { flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: spacing.xs },
  headerSide:  { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontFamily: fonts.headline, fontSize: 17, color: colors.textPrimary },

  section:      { marginBottom: 22 },
  sectionTitle: { fontSize: 14, fontWeight: '600', color: colors.textMuted, marginBottom: 8, paddingHorizontal: 6 },
  card:         { backgroundColor: colors.card, borderRadius: 22, paddingHorizontal: 14, paddingVertical: 2, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  divider:      { height: 1, backgroundColor: colors.border, opacity: 0.8 },

  row:      { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowMain:  { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 13, minHeight: 58, paddingVertical: 8 },
  rowText:  { flex: 1 },
  rowTitle: { fontSize: 15.5, color: colors.textPrimary },
  rowSub:   { fontSize: 12.5, color: colors.textMuted, marginTop: 2 },

  field:      { paddingVertical: 12 },
  fieldLabel: { fontSize: 12.5, color: colors.textMuted, marginBottom: 4 },
  fieldRow:   { flexDirection: 'row', alignItems: 'center', gap: 4 },
  fieldRowLTR: { flexDirection: 'row-reverse' },
  input:      { flex: 1, minWidth: 0, fontSize: 16, color: colors.textPrimary, paddingVertical: 4, paddingHorizontal: 0, textAlign: 'left' },
  inputRTL:   { textAlign: 'right' },
  fieldError: { fontSize: 12, color: colors.urgent, marginTop: 4 },

  saveBtn:         { backgroundColor: colors.textPrimary, borderRadius: radius.md, minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  saveBtnDisabled: { opacity: 0.4 },
  saveBtnText:     { color: '#fff', fontWeight: '700', fontSize: 16 },

  segments:          { flexDirection: 'row', backgroundColor: colors.neutralChip, borderRadius: 13, padding: 3 },
  segment:           { minHeight: 36, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 10 },
  segmentActive:     { backgroundColor: colors.card },
  segmentText:       { fontSize: 13, fontWeight: '600', color: colors.textMuted },
  segmentTextActive: { color: colors.textPrimary },
})

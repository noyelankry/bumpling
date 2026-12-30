import { StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { Text } from './Text'
import { FruitArt } from './FruitArt'
import { FIRST_WEIGHT_WEEK, fruitOfWeek } from '../lib/fruit'
import { babySize } from '../lib/babySize'
import { colors, fonts, radius, spacing } from '../lib/theme'

export function FruitCard({ week }: { week: number }) {
  const { t } = useTranslation('fruit')
  const fruit = fruitOfWeek(week)
  const { mm, headToToeCm } = babySize(week)
  return (
    <View style={styles.card} accessible>
      <View style={styles.art}><FruitArt name={fruit} size={54} /></View>
      <View style={styles.words}>
        <Text style={styles.title}>{t(week < FIRST_WEIGHT_WEEK ? 'length' : 'weight', { fruit: t(`names.${fruit}`) })}</Text>
        <Text style={styles.sub}>{headToToeCm ? t('headToToe', { cm: headToToeCm }) : t('headToBottom', { cm: mm / 10 })}</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  card:  { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.card, borderRadius: radius.xl, padding: spacing.sm, marginBottom: spacing.sm, borderWidth: 1, borderColor: colors.border, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 10, shadowOffset: { width: 0, height: 3 } },
  art:   { width: 64, height: 64, borderRadius: radius.md, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1 },
  title: { fontFamily: fonts.headline, fontSize: 15.5, lineHeight: 21, color: colors.textPrimary },
  sub:   { fontSize: 13, lineHeight: 18, color: colors.textMuted, marginTop: 2 },
})

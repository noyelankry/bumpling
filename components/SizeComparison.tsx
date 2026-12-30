import { StyleSheet, View } from 'react-native'
import { MarkerScribble } from './PenIcon'
import { Text } from './Text'
import type { BabySize } from '../lib/babySize'
import { useLanguage } from '../lib/i18n/LanguageProvider'
import { colors, fonts } from '../lib/theme'

/** What the week compares with, the marker behind the object, and the joke under it. */
export function SizeComparison({ size }: { size: BabySize }) {
  const { language } = useLanguage()
  const line = size.line[language]
  const thing = size.thing[language]
  const split = line.indexOf('. ') + 1
  const text = line.slice(0, split)
  const start = text.lastIndexOf(thing)
  // Hebrew prefixes and punctuation stay attached to the object.
  const from = text.lastIndexOf(' ', start) + 1
  const space = text.indexOf(' ', start + thing.length)
  const to = space < 0 ? text.length : space
  const words = (part: string) => part.split(' ').filter(Boolean).map((word, i) => <Text key={i + word} style={styles.comparison}>{word}</Text>)
  return (
    <View accessible accessibilityLabel={line}>
      <View style={styles.comparisonRow}>
        {words(text.slice(0, from))}
        <View style={styles.thing}>
          {from < start && <Text style={styles.comparison}>{text.slice(from, start)}</Text>}
          <View>
            <View style={styles.thingMarker}><MarkerScribble shown width="100%" height="100%" drawKey={size.week} /></View>
            <Text style={styles.comparison}>{thing}</Text>
          </View>
          {start + thing.length < to && <Text style={styles.comparison}>{text.slice(start + thing.length, to)}</Text>}
        </View>
        {words(text.slice(to))}
      </View>
      <Text style={styles.joke}>{line.slice(split + 1)}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  comparisonRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 4.5 },
  comparison:    { fontFamily: fonts.headline, fontSize: 16, lineHeight: 24, color: colors.textPrimary },
  thing:         { flexDirection: 'row' },
  thingMarker:   { position: 'absolute', top: -2, bottom: -2, left: -6, right: -6 },
  joke:          { fontSize: 14, lineHeight: 20, color: colors.textMuted, textAlign: 'center', marginTop: 1 },
})

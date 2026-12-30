// One part of an earlier pregnancy, to read only.
import { useEffect, useState } from 'react'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { Image } from 'expo-image'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { PenIcon, type PenIconName } from '../components/PenIcon'
import { PlainPage } from '../components/PlainPage'
import { Text } from '../components/Text'
import { SUGGESTED_TAGS } from '../lib/brainDump'
import { getRelationshipOptions, getTopics, optionFor, relationshipOption } from '../lib/birthPrefs'
import { getItemTitle } from '../lib/carePlan'
import { cravingIcon } from '../lib/cravings'
import { getDateLocale } from '../lib/i18n/dateLocale'
import { goBack } from '../lib/navigation'
import { loadNotePhotos } from '../lib/notePhotos'
import { formatTimeLabel } from '../lib/pregnancy'
import { loadPreviousAppointments, loadPreviousEntries, loadPreviousPreferences } from '../lib/previousPregnancies'
import { tryChange } from '../lib/saving'
import { colors, radius, spacing } from '../lib/theme'

type Kind = 'notes' | 'cravings' | 'appointments' | 'preferences'
type Item = { key: string; icon: PenIconName; title: string; lines: string[]; photo?: string }

const fullDate = (date: Date) => date.toLocaleDateString(getDateLocale(), { day: 'numeric', month: 'long', year: 'numeric' })

export default function PreviousItemsScreen() {
  const router = useRouter()
  const { t } = useTranslation('pregnancies')
  const { t: tNotes } = useTranslation('brainDump')
  const { t: tTopics } = useTranslation('birthPrefs')
  const { id, kind } = useLocalSearchParams<{ id: string; kind: Kind }>()
  const [items, setItems] = useState<Item[] | null>(null)
  const leave = () => goBack(router, '/profile')

  async function load(): Promise<Item[]> {
    if (kind === 'appointments') {
      return (await loadPreviousAppointments(id)).map(item => ({
        key: item.id,
        icon: 'calendar',
        title: getItemTitle(item),
        lines: [
          [item.scheduledAt && fullDate(item.scheduledAt), item.scheduledTimeLabel && formatTimeLabel(item.scheduledTimeLabel)].filter(Boolean).join(' · '),
          item.location, item.prepNote, item.visitNotes,
        ].filter((line): line is string => !!line),
      }))
    }
    if (kind === 'preferences') {
      const prefs = await loadPreviousPreferences(id)
      const relationships = getRelationshipOptions(tTopics)
      return getTopics(tTopics).map(topic => ({
        key: topic.id,
        icon: 'check' as const,
        title: topic.navLabel,
        lines: topic.kind === 'contacts'
          ? prefs.supportContacts.map(c => [c.name, relationshipOption(relationships, c.relationship)?.label ?? c.relationship, c.phone].filter(Boolean).join(' · '))
          : [optionFor(topic, prefs.answers[topic.id])?.summary].filter((line): line is string => !!line),
      })).filter(item => item.lines.length > 0)
    }
    const [entries, photos] = await Promise.all([loadPreviousEntries(id), loadNotePhotos()])
    return entries.filter(e => (e.kind === 'craving') === (kind === 'cravings')).map(e => ({
      key: e.id,
      icon: kind === 'cravings' ? cravingIcon(e.text) : e.kind === 'doctor' ? 'stethoscope' : 'heart',
      title: e.text,
      lines: [
        e.details,
        e.linkedAppointmentTitle,
        SUGGESTED_TAGS.filter(tag => e.tags.includes(tag)).map(tag => tNotes(`tag.${tag}` as 'tag.sleep')).concat(e.tags.filter(tag => !SUGGESTED_TAGS.includes(tag))).join(' · '),
        fullDate(new Date(e.createdAt)),
      ].filter((line): line is string => !!line),
      photo: photos[e.id],
    }))
  }

  useEffect(() => { tryChange(load()).then(loaded => (loaded ? setItems(loaded) : leave())) }, [id, kind])

  return (
    <PlainPage title={t(kind)} onBack={leave}>
      {!items ? <ActivityIndicator color={colors.primary} /> : (
        <View style={styles.list}>
          {items.map(item => (
            <View key={item.key} style={styles.card}>
              <View style={styles.row}>
                <View style={styles.thumb}><PenIcon name={item.icon} size={26} /></View>
                <View style={styles.text}>
                  <Text style={styles.title}>{item.title}</Text>
                  {item.lines.map((line, i) => <Text key={i} style={styles.line}>{line}</Text>)}
                </View>
              </View>
              {item.photo && <Image source={item.photo} style={styles.photo} contentFit="contain" accessibilityLabel={tNotes('notePhoto')} />}
            </View>
          ))}
        </View>
      )}
    </PlainPage>
  )
}

const styles = StyleSheet.create({
  list:  { gap: 10 },
  card:  { backgroundColor: colors.card, borderRadius: radius.xl, padding: spacing.sm, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  row:   { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  thumb: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.peach, alignItems: 'center', justifyContent: 'center' },
  text:  { flex: 1 },
  title: { fontSize: 16, fontWeight: '500', color: colors.textPrimary },
  line:  { fontSize: 13.5, lineHeight: 19, color: colors.textMuted, marginTop: 2 },
  photo: { width: '100%', height: 280, marginTop: spacing.sm },
})

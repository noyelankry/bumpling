import { useCallback, useEffect, useRef, useState } from 'react'
import { View, StyleSheet, TouchableOpacity, ScrollView, Alert, Platform } from 'react-native'
import { Text } from '../../components/Text'
import { TextInput } from '../../components/TextInput'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter, useFocusEffect } from 'expo-router'
import { useScrollToTop } from '@react-navigation/native'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { colors, spacing, radius, fonts } from '../../lib/theme'
import { HeaderMark } from '../../components/HeaderMark'
import { HeartLine } from '../../components/illustrations'
import { PenIcon } from '../../components/PenIcon'
import { useLanguage } from '../../lib/i18n/LanguageProvider'
import { useToday } from '../../lib/today'
import { type Entry, lastSeenEntries, loadEntries, addEntry, removeEntry } from '../../lib/brainDump'
import { type ComposerIconName, type CravingStatus, COMPOSER_ICONS, cravingIcon, cravingStatus, formatAdded, isEarlier, lastSeenCravingPartner, loadComposerIcon, loadCravingPartner, notifyPartner, saveComposerIcon, setCravingStatus, sortCravings } from '../../lib/cravings'
import { currentRole, lastSeenRole } from '../../lib/carePlan'
import { subscribeToTable } from '../../lib/supabase'
import { updateWidgetCravings } from '../../lib/widget'
import { tryChange } from '../../lib/saving'
import { showAlert } from '../../lib/alert'
import { enablePush, getPushStatus, type PushStatus } from '../../lib/pushNotifications'

type IoniconsName = React.ComponentProps<typeof Ionicons>['name']
type Action = { icon: IoniconsName; label: string; onPress: () => void; color?: string }

const STATUS = {
  waiting: { icon: 'time-outline', label: 'waiting', color: colors.accentText, background: colors.peach },
  on_the_way: { icon: 'checkmark-circle', label: 'onTheWay', color: colors.scheduledDot, background: colors.sage },
  done: { icon: 'checkmark', label: 'done', color: colors.textMuted, background: colors.neutralChip },
} as const

export default function CravingsScreen() {
  const list = useRef<ScrollView>(null)
  useScrollToTop(list)
  useToday()
  const router = useRouter()
  const { t } = useTranslation('cravings')
  const { isRTL, mirrorStyles } = useLanguage()
  const [entries, setEntries] = useState<Entry[]>(() => lastSeenEntries() ?? [])
  const [loaded, setLoaded] = useState(() => lastSeenEntries() !== null)
  const [isPartnerView, setIsPartnerView] = useState<boolean | null>(() => lastSeenRole() && lastSeenRole() === 'partner')
  const [partnerName, setPartnerName] = useState(() => lastSeenCravingPartner()?.name ?? '')
  const [partnerConnected, setPartnerConnected] = useState(() => lastSeenCravingPartner()?.connected ?? false)
  const [notified, setNotified] = useState<string[]>(() => lastSeenCravingPartner()?.notified ?? [])
  const [pushStatus, setPushStatus] = useState<PushStatus>('unsupported')
  const [text, setText] = useState('')
  const [details, setDetails] = useState('')
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [composerIcon, setComposerIcon] = useState<ComposerIconName>('iceCream')
  const [pickingIcon, setPickingIcon] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const [showEarlier, setShowEarlier] = useState(false)

  useFocusEffect(useCallback(() => {
    const load = () => { loadEntries().then(all => { setEntries(all); setLoaded(true) }) }
    load()
    loadComposerIcon().then(setComposerIcon)
    currentRole().then(role => {
      const partner = role === 'partner'
      setIsPartnerView(partner)
      if (partner) getPushStatus().then(setPushStatus)
      else {
        loadCravingPartner().then(p => { setPartnerName(p.name); setPartnerConnected(p.connected); setNotified(p.notified) })
      }
    })
    // Either of them may be watching this screen when the other changes something.
    return subscribeToTable('brain_dump_entries', load)
  }, []))

  useEffect(() => { if (lastSeenEntries()) updateWidgetCravings(entries) }, [entries])

  async function add() {
    const trimmed = text.trim()
    if (!trimmed || saving) return
    setSaving(true)
    const next = await addEntry(entries, { text: trimmed, details, kind: 'craving' })
    setSaving(false)
    if (next === entries) return showAlert(t('addError'))
    setEntries(next)
    // Not awaited: a failed notification shouldn't hold up saving the craving.
    notifyPartner(next[0].id).then(sent => { if (sent) setNotified(ids => [next[0].id, ...ids]) })
    setText('')
    setDetails('')
    setDetailsOpen(false)
  }

  function pickIcon(icon: ComposerIconName) {
    setComposerIcon(icon)
    setPickingIcon(false)
    saveComposerIcon(icon)
  }

  async function changeStatus(id: string, status: CravingStatus) {
    setOpenId(null)
    if (!await setCravingStatus(id, status)) return showAlert(t('statusError'))
    setEntries(all => all.map(e => e.id === id ? { ...e, done: status === 'done', onTheWay: status === 'on_the_way' } : e))
  }

  function confirmCantGet(id: string) {
    const doUndo = () => changeStatus(id, 'waiting')
    if (Platform.OS === 'web') {
      if (window.confirm(`${t('cantGetTitle')}\n\n${t('cantGetBody')}`)) doUndo()
      return
    }
    Alert.alert(t('cantGetTitle'), t('cantGetBody'), [
      { text: t('cantGetStay'), style: 'cancel' },
      { text: t('cantGetConfirm'), style: 'destructive', onPress: doUndo },
    ])
  }

  async function change(next: Promise<Entry[]>) {
    const changed = await tryChange(next)
    if (changed) setEntries(changed)
  }

  function confirmDelete(id: string) {
    const doDelete = () => change(removeEntry(entries, id))
    if (Platform.OS === 'web') {
      if (window.confirm(t('deleteTitle'))) doDelete()
      return
    }
    Alert.alert(t('deleteTitle'), '', [
      { text: t('cancel'), style: 'cancel' },
      { text: t('delete'), style: 'destructive', onPress: doDelete },
    ])
  }

  async function handleEnablePush() {
    const { status, registered } = await enablePush()
    setPushStatus(status)
    if (status === 'granted' && !registered) showAlert(t('pushErrorTitle'), t('pushErrorBody'))
  }

  function actionsFor(item: Entry): Action[] {
    const status = cravingStatus(item)
    if (isPartnerView) {
      if (status === 'done') return []
      return status === 'waiting'
        ? [{ icon: 'bicycle-outline', label: t('onIt'), onPress: () => changeStatus(item.id, 'on_the_way') }]
        : [{ icon: 'arrow-undo-outline', label: t('undo'), onPress: () => confirmCantGet(item.id) }]
    }
    return [
      status === 'done'
        ? { icon: 'refresh', label: t('again'), onPress: () => changeStatus(item.id, 'waiting') }
        : { icon: 'checkmark', label: t('gotIt'), onPress: () => changeStatus(item.id, 'done') },
      { icon: 'create-outline', label: t('edit'), onPress: () => { setOpenId(null); router.push({ pathname: '/edit-brain-dump', params: { id: item.id } }) } },
      { icon: 'trash-outline', label: t('delete'), onPress: () => confirmDelete(item.id), color: colors.urgent },
    ]
  }

  const cravings = sortCravings(entries)
  const current = cravings.filter(e => !isEarlier(e))
  const earlier = cravings.filter(isEarlier)
  const renderCard = (item: Entry) => (
    <CravingCard
      key={item.id}
      item={item}
      actions={actionsFor(item)}
      open={isPartnerView || openId === item.id}
      onToggle={isPartnerView ? undefined : () => setOpenId(id => id === item.id ? null : item.id)}
    />
  )
  const activeCount = cravings.filter(e => !e.done).length
  const newestWaiting = cravings.find(e => cravingStatus(e) === 'waiting' && e.sharedWithPartner)
  const wasNotified = !!newestWaiting && notified.includes(newestWaiting.id)
  const name = partnerName || t('yourPartner')
  // Hebrew joins "to" onto a Hebrew name and hyphenates it before any other.
  const toName = /^[\u0590-\u05FF]/.test(name) ? `ל${name}` : `ל-${name}`

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={[styles.blobTopRight, mirrorStyles && styles.blobTopRightRTL]} pointerEvents="none" />
      <ScrollView
        ref={list}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        alwaysBounceVertical={false}
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <HeaderMark />
            <Text style={styles.appName}>Bumpling</Text>
          </View>
          <TouchableOpacity style={styles.profileBtn} onPress={() => router.push('/profile')} accessibilityLabel={t('profileLabel')}>
            <Ionicons name="person-outline" size={20} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        {isPartnerView !== null && (
          <>
            <View style={styles.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{t(isPartnerView ? 'partnerTitle' : 'title')}</Text>
                <Text style={styles.subtitle}>{t(isPartnerView ? 'partnerSub' : 'sub')}</Text>
              </View>
              <View style={[styles.heartLine, mirrorStyles && styles.heartLineRTL]}><HeartLine width={112} /></View>
            </View>

            {isPartnerView && (pushStatus === 'askable' || pushStatus === 'blocked') && (
              <TouchableOpacity style={styles.softCard} onPress={handleEnablePush} activeOpacity={0.7} accessibilityRole="button">
                <Ionicons name="notifications-outline" size={22} color={colors.accentText} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.softCardTitle}>{t('pushTitle')}</Text>
                  <Text style={styles.meta}>{t(pushStatus === 'blocked' ? 'pushBlockedBody' : 'pushBody')}</Text>
                </View>
              </TouchableOpacity>
            )}

            {!isPartnerView && (
              <View style={styles.composer}>
                <View style={styles.composerRow}>
                  <TouchableOpacity
                    style={styles.iconBtn}
                    onPress={() => setPickingIcon(open => !open)}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={t('changeIcon')}
                    accessibilityState={{ expanded: pickingIcon }}
                  >
                    <PenIcon name={composerIcon} size={28} />
                  </TouchableOpacity>
                  <TextInput
                    style={[styles.input, isRTL && styles.inputRTL]}
                    value={text}
                    onChangeText={setText}
                    onSubmitEditing={add}
                    returnKeyType="send"
                    placeholder={t('placeholder')}
                    placeholderTextColor={colors.textSecondary}
                  />
                  <TouchableOpacity
                    style={[styles.sendBtn, !text.trim() && styles.sendBtnDisabled]}
                    onPress={add}
                    disabled={!text.trim() || saving}
                    accessibilityRole="button"
                    accessibilityLabel={t('add')}
                  >
                    <Ionicons name="arrow-up" size={20} color="#fff" />
                  </TouchableOpacity>
                </View>
                {pickingIcon && (
                  <View style={styles.iconGrid}>
                    {COMPOSER_ICONS.map(icon => (
                      <TouchableOpacity
                        key={icon}
                        style={[styles.iconChoice, icon === composerIcon && styles.iconChoiceActive]}
                        onPress={() => pickIcon(icon)}
                        accessibilityRole="button"
                        accessibilityLabel={t(`icon.${icon}`)}
                        accessibilityState={{ selected: icon === composerIcon }}
                      >
                        <PenIcon name={icon} size={28} />
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
                <View style={styles.divider} />
                <TouchableOpacity
                  style={styles.detailsToggle}
                  onPress={() => setDetailsOpen(open => !open)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: detailsOpen }}
                >
                  <Text style={styles.detailsToggleText}>{t('moreDetails')}</Text>
                  <Ionicons name={detailsOpen ? 'chevron-up' : 'chevron-down'} size={15} color={colors.textMuted} />
                </TouchableOpacity>
                {detailsOpen && (
                  <TextInput
                    style={[styles.detailsInput, isRTL && styles.inputRTL]}
                    value={details}
                    onChangeText={setDetails}
                    placeholder={t('detailsPlaceholder')}
                    placeholderTextColor={colors.textSecondary}
                    multiline
                  />
                )}
              </View>
            )}

            <View style={styles.listHeader}>
              <Text style={styles.listTitle}>{t(isPartnerView ? 'partnerListTitle' : 'listTitle')}</Text>
              {activeCount > 0 && (
                <View style={[styles.pill, { backgroundColor: colors.peach }]}>
                  <Text style={[styles.pillText, { color: colors.accentText }]}>{t('active', { count: activeCount })}</Text>
                </View>
              )}
            </View>

            {current.length === 0 ? (
              loaded && <Text style={styles.emptyText}>{t(isPartnerView ? 'partnerEmpty' : 'empty')}</Text>
            ) : (
              <View style={styles.list}>{current.map(renderCard)}</View>
            )}

            {newestWaiting && (isPartnerView || partnerConnected) && (
              <View style={styles.softCard}>
                <PenIcon name="heart" size={26} color={colors.accentText} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.softCardTitle}>
                    {isPartnerView ? t('partnerSign') : t(wasNotified ? 'notified' : 'visible', { name, toName })}
                  </Text>
                  <Text style={styles.meta}>{t('signBody')}</Text>
                </View>
              </View>
            )}

            {earlier.length > 0 && (
              <>
                <TouchableOpacity
                  style={styles.earlier}
                  onPress={() => { setShowEarlier(!showEarlier); setOpenId(null) }}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: showEarlier }}
                >
                  <Text style={styles.earlierText}>{t('earlier')} ({earlier.length})</Text>
                  <Ionicons name={showEarlier ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textMuted} />
                </TouchableOpacity>
                {showEarlier && <View style={styles.list}>{earlier.map(renderCard)}</View>}
              </>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

function CravingCard({ item, actions, open, onToggle }: {
  item: Entry
  actions: Action[]
  open: boolean
  onToggle?: () => void
}) {
  const { t } = useTranslation('cravings')
  const status = STATUS[cravingStatus(item)]
  return (
    <View style={styles.card}>
      <View style={styles.cardRow}>
        <View style={styles.thumb}>
          <PenIcon name={cravingIcon(item.text)} size={28} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle} numberOfLines={open ? undefined : 2}>{item.text}</Text>
          {!!item.details && <Text style={styles.meta} numberOfLines={open ? undefined : 1}>{item.details}</Text>}
          <Text style={styles.meta}>{formatAdded(item.createdAt)}</Text>
          {!item.sharedWithPartner && <Text style={styles.meta}>{t('onlyYou')}</Text>}
        </View>
        <View style={[styles.pill, { backgroundColor: status.background }]}>
          <Ionicons name={status.icon} size={14} color={status.color} />
          <Text style={[styles.pillText, { color: status.color }]}>{t(status.label)}</Text>
        </View>
        {onToggle && (
          <TouchableOpacity
            style={styles.moreBtn}
            onPress={onToggle}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={t('options', { craving: item.text })}
            accessibilityState={{ expanded: open }}
          >
            <Ionicons name="ellipsis-horizontal" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>
      {open && actions.length > 0 && (
        <View style={styles.actions}>
          {actions.map(action => (
            <TouchableOpacity key={action.label} style={styles.action} onPress={action.onPress} accessibilityRole="button">
              <Ionicons name={action.icon} size={15} color={action.color ?? colors.textPrimary} />
              <Text style={[styles.actionText, action.color && { color: action.color }]}>{action.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: colors.background, position: 'relative', overflow: 'hidden' },
  blobTopRight: { position: 'absolute', top: -170, right: -150, width: 400, height: 400, borderRadius: 200, backgroundColor: colors.peach, opacity: 0.4 },
  blobTopRightRTL: { right: 'auto', left: -150 },
  scroll: { paddingHorizontal: 20, paddingTop: 28, paddingBottom: 40 },

  header:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md, paddingHorizontal: 8 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  appName:    { fontSize: 24, fontWeight: '700', color: colors.textPrimary },
  profileBtn: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },

  titleRow:  { flexDirection: 'row', alignItems: 'flex-start', gap: 18, marginBottom: 24, paddingStart: 8 },
  title:     { fontFamily: fonts.headline, fontSize: 24, lineHeight: 31, color: colors.textPrimary },
  subtitle:  { fontSize: 14, color: colors.textMuted, marginTop: 6, lineHeight: 20 },
  heartLine: { marginRight: -20, marginTop: 6 },
  heartLineRTL: { marginRight: 0, marginLeft: -20 },

  composer:    { backgroundColor: colors.peach, borderRadius: radius.xl, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6, marginBottom: 28 },
  composerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  input:       { flex: 1, minHeight: 44, fontSize: 16, color: colors.textPrimary, textAlign: 'left' },
  inputRTL:    { textAlign: 'right' },
  sendBtn:     { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  sendBtnDisabled: { opacity: 0.45 },
  iconBtn:       { width: 32, height: 44, alignItems: 'center', justifyContent: 'center' },
  iconGrid:      { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginTop: 8 },
  iconChoice:    { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  iconChoiceActive: { backgroundColor: colors.card },
  divider:     { height: 1, backgroundColor: colors.peachDeep, opacity: 0.6, marginTop: 10 },
  detailsToggle:     { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, alignSelf: 'flex-start' },
  detailsToggleText: { fontSize: 13.5, color: colors.textMuted },
  detailsInput:      { minHeight: 60, fontSize: 14.5, color: colors.textPrimary, backgroundColor: colors.card, borderRadius: radius.md, padding: spacing.sm, marginBottom: 10, textAlignVertical: 'top', textAlign: 'left' },

  listHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 30, marginBottom: spacing.sm, paddingHorizontal: 4 },
  listTitle:  { fontSize: 17, fontWeight: '600', color: colors.textPrimary },
  emptyText:  { fontSize: 14, color: colors.textMuted, lineHeight: 20, paddingHorizontal: 4 },
  list:       { gap: 10, marginBottom: 24 },
  earlier:     { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, minHeight: 44, paddingHorizontal: 4 },
  earlierText: { fontSize: 14, color: colors.textMuted },

  card:      { backgroundColor: colors.card, borderRadius: radius.xl, padding: spacing.sm, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  cardRow:   { flexDirection: 'row', alignItems: 'center', gap: 10 },
  thumb:     { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.peach, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 16, fontWeight: '500', color: colors.textPrimary },
  meta:      { fontSize: 12.5, color: colors.textMuted, marginTop: 2 },
  moreBtn:   { paddingHorizontal: 4, paddingVertical: 8 },

  pill:     { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 6, borderRadius: radius.pill },
  pillText: { fontSize: 12, fontWeight: '600' },

  actions:    { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: spacing.sm },
  action:     { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 14, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  actionText: { fontSize: 13, fontWeight: '600', color: colors.textPrimary },

  softCard:      { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.peach, borderRadius: radius.xl, paddingHorizontal: 18, paddingVertical: 14, marginBottom: spacing.sm },
  softCardTitle: { fontSize: 14.5, fontWeight: '600', color: colors.textPrimary },
})

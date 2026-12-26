// Live sharing of the timer. The phone stays the source of truth; the server only gets a copy, and only while she shares.
import { useCallback, useState } from 'react'
import { useFocusEffect } from 'expo-router'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { supabase, subscribeToTable } from './supabase'
import { currentPregnancyId } from './carePlan'
import { lastUserId } from './session'
import { currentSession, hasReached, loadContractions, loadContractionPlan, type Contraction } from './contractions'

const RETRY_MS = 10_000
const SEND_TIMEOUT_MS = 8000
const POLL_MS = 15_000

/** `pending` means the server doesn't have the latest yet. */
export type ShareState = { partnerId: string | null; pending: boolean }

// A new install starts pending, so a share left on by an old phone gets switched off.
const FRESH: ShareState = { partnerId: null, pending: true }

const shareKey = (userId: string) => `bumpling_contraction_share_${userId}`

async function load(userId: string): Promise<ShareState> {
  const saved = await AsyncStorage.getItem(shareKey(userId))
  return saved ? JSON.parse(saved) : FRESH
}

const listeners = new Set<(state: ShareState) => void>()

async function store(userId: string, state: ShareState) {
  await AsyncStorage.setItem(shareKey(userId), JSON.stringify(state))
  listeners.forEach(listener => listener(state))
}

export async function loadShare(): Promise<ShareState> {
  const userId = await lastUserId()
  return userId ? load(userId) : FRESH
}

export function onShareChange(listener: (state: ShareState) => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

let version = 0
let queue: Promise<void> = Promise.resolve()
let retry: ReturnType<typeof setTimeout> | undefined

/** For account deletion; the server's copy goes with the account. */
export async function clearShare(): Promise<void> {
  const userId = await lastUserId()
  if (userId) await AsyncStorage.removeItem(shareKey(userId))
}

/** Shares with this partner, or stops with `null`. Remembered at once and sent when there's a connection. */
export async function setShare(partnerId: string | null): Promise<void> {
  const userId = await lastUserId()
  if (!userId) return
  version++
  await store(userId, { partnerId, pending: true })
  syncShare()
}

/** Call after the log or the doctor's numbers change. */
export async function shareChanged(): Promise<void> {
  const { partnerId } = await loadShare()
  if (partnerId) await setShare(partnerId)
}

/** Sends whatever the server is missing, and keeps retrying until it gets there. */
export function syncShare(): void {
  queue = queue.then(push).catch(retryLater)
}

function retryLater() {
  clearTimeout(retry)
  retry = setTimeout(syncShare, RETRY_MS)
}

async function push() {
  const userId = await lastUserId()
  if (!userId) return
  const sending = version
  const { partnerId, pending } = await load(userId)
  if (!pending) return
  await send(partnerId)
  if (version === sending) await store(userId, { partnerId, pending: false })
}

async function send(partnerId: string | null) {
  const pregnancyId = await currentPregnancyId()
  if (!pregnancyId) throw new Error('no-pregnancy')
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), SEND_TIMEOUT_MS)
  try {
    const table = supabase.from('contraction_shares')
    if (!partnerId) {
      const { error } = await table.update({ sharing: false, contractions: [], reached: false })
        .eq('pregnancy_id', pregnancyId).abortSignal(abort.signal)
      if (error) throw error
      return
    }
    const [all, plan] = await Promise.all([loadContractions(), loadContractionPlan()])
    const now = Date.now()
    const { error } = await table.upsert({
      pregnancy_id: pregnancyId,
      partner_id: partnerId,
      sharing: true,
      contractions: currentSession(all, now),
      reached: hasReached(all, plan.doctorRule, now),
    }).abortSignal(abort.signal)
    if (error) throw error
  } finally {
    clearTimeout(timer)
  }
}

export type SharedContractions = { contractions: Contraction[]; reached: boolean; updatedAt: number }

/** What the partner sees: `undefined` until known, `null` when nothing is shared. Keeps the last answer when offline. */
export function useSharedContractions(enabled = true) {
  const [shared, setShared] = useState<SharedContractions | null>()
  const [offline, setOffline] = useState(false)

  useFocusEffect(useCallback(() => {
    if (!enabled) return
    let gone = false
    let latest = 0
    const refresh = async () => {
      const request = ++latest
      const { data, error } = await supabase.from('contraction_shares').select('sharing,contractions,reached,updated_at').maybeSingle()
      if (gone || request !== latest) return
      setOffline(!!error)
      if (error) return
      setShared(data?.sharing ? { contractions: data.contractions, reached: data.reached, updatedAt: Date.parse(data.updated_at) } : null)
    }
    refresh()
    const unsubscribe = subscribeToTable('contraction_shares', refresh)
    // Catches anything missed while the live connection was down.
    const timer = setInterval(refresh, POLL_MS)
    return () => { gone = true; clearInterval(timer); unsubscribe() }
  }, [enabled]))

  return { shared, offline }
}

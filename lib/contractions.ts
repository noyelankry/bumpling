// Contraction log and birth-day plan, kept on this phone so timing works without a connection.
import AsyncStorage from '@react-native-async-storage/async-storage'
import { supabase } from './supabase'
import { currentPregnancyId } from './carePlan'
import { lastUserId } from './session'
import { pregnancySuffix, removeForAll } from './phonePregnancy'
import { EMPTY_PLAN, type Contraction, type ContractionPlan } from './contractionRules'

export * from './contractionRules'

const logBase = async () => `tinyfistbump_contractions_${(await lastUserId()) ?? 'local'}`
const planBase = async () => `tinyfistbump_contraction_plan_${(await lastUserId()) ?? 'local'}`
const logKey = async (pregnancyId?: string) => (await logBase()) + (await pregnancySuffix(pregnancyId))
const planKey = async (pregnancyId?: string) => (await planBase()) + (await pregnancySuffix(pregnancyId))

async function read<T>(key: string, fallback: T): Promise<T> {
  const saved = await AsyncStorage.getItem(key)
  try {
    return saved ? JSON.parse(saved) : fallback
  } catch {
    return fallback
  }
}

/** The current pregnancy's, or an earlier one's. */
export async function loadContractions(pregnancyId?: string): Promise<Contraction[]> {
  return read(await logKey(pregnancyId), [])
}

// Queued so two quick taps can't be written out of order.
let writing: Promise<unknown> = Promise.resolve()

export function saveContractions(list: Contraction[]): Promise<void> {
  const write = writing.then(async () => AsyncStorage.setItem(await logKey(), JSON.stringify(list)))
  writing = write.catch(() => {})
  return write
}

export async function loadContractionPlan(pregnancyId?: string): Promise<ContractionPlan> {
  return { ...EMPTY_PLAN, ...(await read<Partial<ContractionPlan>>(await planKey(pregnancyId), {})) }
}

export async function saveContractionPlan(plan: ContractionPlan): Promise<void> {
  await AsyncStorage.setItem(await planKey(), JSON.stringify(plan))
}

/** `id` is set once the partner has joined the app; `name` is empty if it wasn't filled in. */
export type LinkedPartner = { name: string; id?: string }

const partnerKey = async () => `tinyfistbump_contraction_partner_${(await lastUserId()) ?? 'local'}`

/** Last known partner, readable without a connection. */
export async function savedPartner(): Promise<LinkedPartner | null> {
  return read(await partnerKey(), null)
}

/** The accepted partner or saved partner contact; keeps the last known answer when the server can't be reached. */
export async function refreshPartner(): Promise<LinkedPartner | null> {
  const pregnancyId = await currentPregnancyId()
  if (!pregnancyId) return savedPartner()
  const [member, contact] = await Promise.all([
    supabase.from('pregnancy_members').select('user_id').eq('pregnancy_id', pregnancyId).eq('role', 'partner').not('accepted_at', 'is', null).limit(1).maybeSingle(),
    supabase.from('partner_contacts').select('name').maybeSingle(),
  ])
  if (member.error || contact.error) return savedPartner()
  const name = contact.data?.name?.trim().split(/\s+/)[0] ?? ''
  const partner = member.data || name ? { name, id: member.data?.user_id } : null
  await AsyncStorage.setItem(await partnerKey(), JSON.stringify(partner))
  return partner
}

/** Forgets who is linked until the server says so again. */
export async function forgetSavedPartner(): Promise<void> {
  await AsyncStorage.removeItem(await partnerKey())
}

/** One earlier pregnancy's, when she deletes it. */
export async function clearContractionsOf(pregnancyId: string): Promise<void> {
  await Promise.all([AsyncStorage.removeItem(await logKey(pregnancyId)), AsyncStorage.removeItem(await planKey(pregnancyId))])
}

/** For account deletion only; call it before signing out. Signing out keeps the log. */
export async function clearContractionData(): Promise<void> {
  await Promise.all([removeForAll(await logBase()), removeForAll(await planBase()), forgetSavedPartner()])
}

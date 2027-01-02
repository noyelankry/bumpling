// What the bell lists: worked out from the plan and the cravings, so nothing handled stays. No device or network access.
import type { Entry } from './brainDump'
import type { Updates } from './carePlan'
import { daysBetween, gestationalAge, type CareItem } from './pregnancy'
import { activeSettings, allReminders, type ReminderSettings } from './reminderPlan'
import { parseTimeLabel } from './timeLabel'

/** `id` changes when there is something new to say about the same thing. */
export type Alert = { id: string; at: Date; path: string } & (
  | { kind: 'book'; items: CareItem[]; bookBy: Date }
  | { kind: 'visit'; item: CareItem; today: boolean; time?: string }
  | { kind: 'newWeek'; week: number }
  | { kind: 'craving' | 'onTheWay'; text: string }
)

export type AlertSource = {
  items: CareItem[]
  lmp: Date
  updates: Updates
  isPartner: boolean
  settings: ReminderSettings
  entries: Entry[]
}

function isOver(item: CareItem, now: Date): boolean {
  const time = parseTimeLabel(item.scheduledTimeLabel)
  const day = item.scheduledAt
  return !!time && !!day && new Date(day.getFullYear(), day.getMonth(), day.getDate(), time.hours, time.minutes) <= now
}

function fromReminders({ items, lmp, updates, settings: saved }: AlertSource, now: Date): Alert[] {
  const settings = activeSettings(saved, updates)
  if (!settings) return []
  const alerts = new Map<string, Alert>()
  // In order of time, so the later reminder about the same thing replaces the earlier one.
  for (const r of allReminders(items, lmp, settings, now)) {
    if (r.at > now) break
    const base = { id: `${r.id}@${r.at.getTime()}`, at: r.at, path: r.path }
    if (r.kind === 'bookSoon' || r.kind === 'bookTomorrow') {
      alerts.set(`book-${r.bookBy.getTime()}`, { ...base, kind: 'book', items: r.items, bookBy: r.bookBy })
    } else if (r.kind === 'newWeek') {
      if (r.week === gestationalAge(lmp, now).weeks) alerts.set('week', { ...base, kind: 'newWeek', week: r.week })
    } else if (r.kind === 'visitTomorrow' || r.kind === 'visitSoon') {
      const [item] = r.items
      if (!isOver(item, now)) alerts.set(`visit-${item.id}`, { ...base, kind: 'visit', item, today: daysBetween(now, item.scheduledAt!) === 0, time: r.time })
    }
  }
  return [...alerts.values()]
}

const cravingAlertId = (e: Entry) => `${e.onTheWay ? 'onTheWay' : 'craving'}-${e.id}`

/** Without the cravings that have moved on, so one she asks for again counts as new. */
export function stillSeen(seen: string[], entries: Entry[]): string[] {
  const current = entries.filter(e => e.kind === 'craving' && !e.done).map(cravingAlertId)
  return seen.filter(id => !/^(craving|onTheWay)-/.test(id) || current.includes(id))
}

function fromCravings({ entries, isPartner }: AlertSource): Alert[] {
  return entries
    .filter(e => e.kind === 'craving' && !e.done && e.sharedWithPartner && e.onTheWay !== isPartner)
    .map(e => {
      return { id: cravingAlertId(e), kind: isPartner ? 'craving' : 'onTheWay', at: new Date(e.createdAt), path: '/(tabs)/cravings', text: e.text }
    })
}

/** Newest first. */
export function currentAlerts(source: AlertSource, now: Date): Alert[] {
  return [...fromReminders(source, now), ...fromCravings(source)].sort((a, b) => b.at.getTime() - a.at.getTime())
}

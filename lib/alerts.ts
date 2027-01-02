// What the bell lists: worked out from the plan and the cravings, so nothing handled stays. No device or network access.
import type { Entry } from './brainDump'
import type { Updates } from './carePlan'
import { addDays, daysBetween, gestationalAge, type CareItem } from './pregnancy'
import { activeSettings, allReminders, type ReminderSettings } from './reminderPlan'
import { parseTimeLabel } from './timeLabel'

/** `id` changes when there is something new to say about the same thing. */
export type Alert = { id: string; at: Date; path: string } & (
  | { kind: 'book'; items: CareItem[]; bookBy: Date }
  | { kind: 'visit'; item: CareItem; today: boolean; time?: string }
  | { kind: 'newWeek'; week: number }
  | { kind: 'craving' | 'onTheWay'; text: string }
  | { kind: 'bag'; left: number }
)

export type AlertSource = {
  items: CareItem[]
  lmp: Date
  updates: Updates
  isPartner: boolean
  settings: ReminderSettings
  entries: Entry[]
  /** Things still to pack; 0 while that isn't known or doesn't matter yet. */
  bagLeft: number
}

const BAG_WEEK = 35

/** Whether the hospital bag belongs in the list, so whether it's worth loading. */
export function isBagTime(lmp: Date, updates: Updates | null, now: Date): boolean {
  return updates === 'on' && gestationalAge(lmp, now).weeks >= BAG_WEEK
}

/** When a booked appointment begins, if it has a time. */
function startOf(item: CareItem): Date | null {
  const time = parseTimeLabel(item.scheduledTimeLabel)
  const day = item.scheduledAt
  return time && day ? new Date(day.getFullYear(), day.getMonth(), day.getDate(), time.hours, time.minutes) : null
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
      const start = startOf(item)
      if (!start || start > now) alerts.set(`visit-${item.id}`, { ...base, kind: 'visit', item, today: daysBetween(now, item.scheduledAt!) === 0, time: r.time })
    }
  }
  return [...alerts.values()]
}

export type WidgetLine = { from: number; alert: { kind: 'visitToday' | 'visitTomorrow' } | { kind: 'book'; count: number } | null }

const WIDGET_DAYS = 14

function widgetAlert(source: AlertSource, seen: string[], now: Date): WidgetLine['alert'] {
  const unseen = fromReminders(source, now).filter(a => !seen.includes(a.id))
  const visits = unseen.flatMap(a => (a.kind === 'visit' ? [a.today] : []))
  if (visits.length) return { kind: visits.includes(true) ? 'visitToday' : 'visitTomorrow' }
  const count = unseen.reduce((sum, a) => sum + (a.kind === 'book' ? a.items.length : 0), 0)
  return count ? { kind: 'book', count } : null
}

/** What the widget says from each moment (epoch seconds) on, worked out ahead because an iPhone widget can't ask the app. */
export function widgetLines(source: AlertSource, seen: string[], now: Date): WidgetLine[] {
  const settings = activeSettings(source.settings, source.updates)
  if (!settings) return []
  const midnight = (days: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days)
  const end = midnight(WIDGET_DAYS)
  const moments = [
    ...Array.from({ length: WIDGET_DAYS - 1 }, (_, i) => midnight(i + 1)),
    ...allReminders(source.items, source.lmp, settings, now).map(r => r.at),
    ...source.items.flatMap(item => startOf(item) ?? []),
  ].filter(at => at > now && at < end).sort((a, b) => a.getTime() - b.getTime())

  // The first has no start time, so redrawing the same day writes the same thing.
  const lines: WidgetLine[] = [{ from: 0, alert: widgetAlert(source, seen, now) }]
  for (const at of moments) {
    const alert = widgetAlert(source, seen, at)
    if (JSON.stringify(alert) !== JSON.stringify(lines[lines.length - 1].alert)) lines.push({ from: at.getTime() / 1000, alert })
  }
  return [...lines, { from: end.getTime() / 1000, alert: null }]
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

function fromBag({ lmp, updates, bagLeft }: AlertSource, now: Date): Alert[] {
  if (!bagLeft || !isBagTime(lmp, updates, now)) return []
  return [{ id: 'bag', kind: 'bag', left: bagLeft, at: addDays(lmp, BAG_WEEK * 7), path: '/hospital-bag' }]
}

/** Newest first. */
export function currentAlerts(source: AlertSource, now: Date): Alert[] {
  return [...fromReminders(source, now), ...fromCravings(source), ...fromBag(source, now)].sort((a, b) => b.at.getTime() - a.at.getTime())
}

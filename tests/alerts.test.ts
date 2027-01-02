import { currentAlerts, stillSeen, widgetLines, type AlertSource } from '../lib/alerts'
import type { Entry } from '../lib/brainDump'
import { DEFAULT_REMINDERS, PARTNER_REMINDERS } from '../lib/reminderPlan'

const lmp = new Date(2026, 2, 1)
// Best booked by 27 May 2026; the window closes on 6 June.
const scan = { id: 'scan', title: 'Scan', windowStartWeek: 11, windowEndWeek: 13, bookingLeadDays: 10 }
const visit = { ...scan, scheduledAt: new Date(2026, 4, 20), scheduledTimeLabel: '10:30' }
const craving = (o: Partial<Entry>): Entry => ({ id: 'c', text: 'Pizza', kind: 'craving', tags: [], done: false, onTheWay: false, createdAt: '2026-05-01T10:00:00Z', sharedWithPartner: true, ...o })
const source = (o: Partial<AlertSource>): AlertSource => ({ items: [], lmp, updates: 'on', isPartner: false, settings: DEFAULT_REMINDERS, entries: [], bagLeft: 0, ...o })
const kinds = (o: Partial<AlertSource>, now: Date) => currentAlerts(source(o), now).map(a => a.kind)

test('something to book: listed from its first reminder until the window closes, once', () => {
  const at = (...d: [number, number, number]) => currentAlerts(source({ items: [scan] }), new Date(2026, ...d))
  expect(at(4, 20, 9)).toEqual([])
  expect(at(4, 20, 11)).toHaveLength(1)
  expect(at(4, 30, 11)).toHaveLength(1)
  expect(at(4, 26, 11)[0].id).not.toBe(at(4, 20, 11)[0].id)
  expect(at(5, 7, 11)).toEqual([])
})

test('leaves the list once booked, done or skipped', () => {
  const now = new Date(2026, 4, 21, 12)
  expect(kinds({ items: [{ ...scan, scheduledAt: new Date(2026, 5, 1) }] }, now)).toEqual([])
  expect(kinds({ items: [{ ...scan, done: true }, { ...scan, id: 'b', skipped: true }] }, now)).toEqual([])
})

test('an appointment: from the evening before until it starts', () => {
  const at = (day: number, hour: number) => currentAlerts(source({ items: [visit] }), new Date(2026, 4, day, hour))
  expect(at(19, 18)).toEqual([])
  expect(at(19, 20)).toMatchObject([{ kind: 'visit', today: false, time: '10:30' }])
  expect(at(20, 9)).toMatchObject([{ kind: 'visit', today: true }])
  expect(at(20, 11)).toEqual([])
})

test('only the current week', () => {
  const settings = { ...DEFAULT_REMINDERS, newWeek: { on: true, time: '09:00' } }
  expect(currentAlerts(source({ settings }), new Date(2026, 4, 20, 12))).toMatchObject([{ kind: 'newWeek', week: 11 }])
})

test('nothing about the pregnancy once updates are stopped; only visits after the last week', () => {
  expect(kinds({ items: [visit], updates: 'stopped' }, new Date(2026, 4, 20, 9))).toEqual([])
  expect(kinds({ items: [visit, { ...scan, id: 'b' }], updates: 'over' }, new Date(2026, 4, 20, 10, 15))).toEqual(['visit'])
})

test('cravings: waiting ones for a partner, ones on the way for her', () => {
  const entries = [craving({}), craving({ id: 'd', onTheWay: true }), craving({ id: 'e', done: true }), craving({ id: 'f', sharedWithPartner: false })]
  const ids = (isPartner: boolean) => currentAlerts(source({ entries, isPartner, settings: PARTNER_REMINDERS }), new Date(2026, 4, 20)).map(a => a.id)
  expect(ids(true)).toEqual(['craving-c'])
  expect(ids(false)).toEqual(['onTheWay-d'])
})

test('a craving that moved on is forgotten, so asking again is new', () => {
  const seen = ['craving-c', 'onTheWay-d', 'visit-soon-scan@1']
  expect(stillSeen(seen, [craving({}), craving({ id: 'd', onTheWay: true })])).toEqual(seen)
  expect(stillSeen(seen, [craving({ onTheWay: true }), craving({ id: 'd', done: true })])).toEqual(['visit-soon-scan@1'])
})

test('widget: worked out ahead, until it starts, and never repeats what was seen', () => {
  const now = new Date(2026, 4, 18, 12)
  const lines = (seen: string[]) => widgetLines(source({ items: [visit] }), seen, now).map(l => [l.from && new Date(l.from * 1000).toString(), l.alert?.kind])
  const end = [new Date(2026, 5, 1).toString(), undefined]
  expect(lines([])).toEqual([
    [0, undefined],
    [new Date(2026, 4, 19, 19).toString(), 'visitTomorrow'],
    [new Date(2026, 4, 20).toString(), 'visitToday'],
    [new Date(2026, 4, 20, 10, 30).toString(), undefined],
    end,
  ])
  const evening = new Date(2026, 4, 19, 19).getTime()
  expect(lines([`visit-tomorrow-scan@${evening}`])[1]).toEqual([new Date(2026, 4, 20, 8, 30).toString(), 'visitToday'])
})

test('widget: counts everything to book, and an appointment comes first', () => {
  const now = new Date(2026, 4, 21, 12)
  const first = (o: Partial<AlertSource>) => widgetLines(source(o), [], now)[0].alert
  const later = { ...scan, id: 'b', bookingLeadDays: 9 }
  expect(first({ items: [scan, later] })).toEqual({ kind: 'book', count: 2 })
  expect(first({ items: [scan, { ...visit, id: 'v', scheduledAt: new Date(2026, 4, 21), scheduledTimeLabel: '15:00' }] })).toEqual({ kind: 'visitToday' })
  expect(widgetLines(source({ items: [scan], updates: 'stopped' }), [], now)).toEqual([])
})

test('the hospital bag: from week 35 until everything but the last-minute things is packed', () => {
  const week = (n: number) => new Date(2026, 2, 1 + n * 7, 12)
  expect(kinds({ bagLeft: 3 }, week(34))).toEqual([])
  expect(kinds({ bagLeft: 3 }, week(35))).toEqual(['bag'])
  expect(kinds({ bagLeft: 0 }, week(35))).toEqual([])
  expect(kinds({ bagLeft: 3, updates: 'stopped' }, week(35))).toEqual([])
})

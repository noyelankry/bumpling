import { DEFAULT_REMINDERS, planReminders } from '../lib/reminderPlan'

const item = { id: 'scan', title: 'Scan', windowStartWeek: 11, windowEndWeek: 13, bookingLeadDays: 10 }
const lmp = new Date(2026, 2, 1)
const now = new Date(2026, 2, 5, 12)

test('two reminders before a booking deadline, at the chosen time', () => {
  const plan = planReminders([item], lmp, DEFAULT_REMINDERS, now)
  expect(plan.map(r => [r.kind, r.at.toString()])).toEqual([
    ['bookSoon', new Date(2026, 4, 14, 10).toString()],
    ['bookTomorrow', new Date(2026, 4, 20, 10).toString()],
  ])
})

test('a booked appointment: the evening before, and two hours ahead', () => {
  const booked = { ...item, scheduledAt: new Date(2026, 4, 20), scheduledTimeLabel: '10:30' }
  expect(planReminders([booked], lmp, DEFAULT_REMINDERS, now).map(r => [r.kind, r.at.toString()])).toEqual([
    ['visitTomorrow', new Date(2026, 4, 19, 19).toString()],
    ['visitSoon', new Date(2026, 4, 20, 8, 30).toString()],
  ])
})

test('nothing for what is done, skipped or already over', () => {
  const items = [{ ...item, done: true }, { ...item, id: 'b', skipped: true }, { ...item, id: 'c', scheduledAt: new Date(2026, 2, 2) }]
  expect(planReminders(items, lmp, DEFAULT_REMINDERS, now)).toEqual([])
})

test('never more than an iPhone keeps', () => {
  const many = Array.from({ length: 80 }, (_, i) => ({ ...item, id: `i${i}`, windowEndWeek: 13 + i / 7 }))
  expect(planReminders(many, lmp, DEFAULT_REMINDERS, now)).toHaveLength(60)
})

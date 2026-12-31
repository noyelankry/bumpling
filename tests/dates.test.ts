import { addDays, computeCareItems, daysBetween, gestationalAge } from '../lib/pregnancy'
import { dayToStored, fromLocalDateString, storedToDay, toLocalDateString } from '../lib/carePlan'

const day = (text: string) => fromLocalDateString(text)

test('the due date is 280 calendar days after every possible last period', () => {
  for (let i = 0; i < 730; i++) {
    const lmp = new Date(2026, 0, 1 + i)
    const due = addDays(lmp, 280)
    expect(Date.UTC(due.getFullYear(), due.getMonth(), due.getDate()) - Date.UTC(2026, 0, 1 + i)).toBe(280 * 86400000)
    expect(daysBetween(lmp, due)).toBe(280)
  }
})

test('weeks and days', () => {
  expect(gestationalAge(day('2026-03-01'), day('2026-05-24'))).toEqual({ weeks: 12, days: 0, totalDays: 84 })
  expect(gestationalAge(day('2026-03-01'), day('2026-05-23')).weeks).toBe(11)
})

test('an appointment is stored as the same calendar day in any time zone', () => {
  for (const hour of [0, 9, 23]) {
    const stored = dayToStored(new Date(2027, 0, 14, hour, 30))
    expect(stored).toBe('2027-01-14T00:00:00.000Z')
    expect(toLocalDateString(storedToDay(stored))).toBe('2027-01-14')
  }
})

test('appointments saved by older versions keep their day', () => {
  expect(toLocalDateString(storedToDay(new Date(2027, 0, 14).toISOString()))).toBe('2027-01-14')
  expect(toLocalDateString(storedToDay(new Date(2027, 6, 14, 15, 20).toISOString()))).toBe('2027-07-14')
})

test('what each test on the plan needs', () => {
  const item = { id: 'x', title: 'X', windowStartWeek: 11, windowEndWeek: 13, bookingLeadDays: 10 }
  const status = (today: string, more = {}) => computeCareItems([{ ...item, ...more }], day('2026-03-01'), day(today))[0].status
  expect(status('2026-03-10')).toBe('future')
  expect(status('2026-05-01')).toBe('actionable')
  expect(status('2026-06-10')).toBe('missed')
  expect(status('2026-05-20', { scheduledAt: day('2026-05-20') })).toBe('scheduled')
  expect(status('2026-05-21', { scheduledAt: day('2026-05-20') })).toBe('past')
  expect(status('2026-06-10', { done: true })).toBe('done')
})

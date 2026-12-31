import { currentSession, hasReached, statsFor, type Contraction } from '../lib/contractionRules'

const MIN = 60_000
const start = Date.UTC(2027, 0, 1)
const every = (minutes: number, count: number, seconds = 60): Contraction[] =>
  Array.from({ length: count }, (_, i) => ({ id: `${i}`, start: start + i * minutes * MIN, end: start + i * minutes * MIN + seconds * 1000 }))
const end = (list: Contraction[]) => list[list.length - 1].start + MIN
const rule = { everyMin: 5, lastSec: 60, forMin: 60 }

test("reached only when the doctor's numbers are met", () => {
  const steady = every(5, 13)
  expect(hasReached(steady, rule, end(steady))).toBe(true)
  const short = every(5, 6)
  expect(hasReached(short, rule, end(short))).toBe(false)
  const slow = every(8, 13)
  expect(hasReached(slow, rule, end(slow))).toBe(false)
  const brief = every(5, 13, 20)
  expect(hasReached(brief, rule, end(brief))).toBe(false)
  expect(hasReached(steady, null, end(steady))).toBe(false)
})

test('one missed tap does not hide a pattern, and easing off does not undo it', () => {
  const missed = every(5, 14).filter((_, i) => i !== 6)
  expect(hasReached(missed, rule, end(missed))).toBe(true)
  const eased = [...every(5, 13), { id: 'late', start: start + 90 * MIN, end: start + 91 * MIN }]
  expect(hasReached(eased, rule, end(eased))).toBe(true)
})

test('a two hour break starts over', () => {
  const list = [...every(5, 3), { id: 'new', start: start + 180 * MIN, end: start + 181 * MIN }]
  expect(currentSession(list, start + 182 * MIN).map(c => c.id)).toEqual(['new'])
  expect(currentSession(every(5, 3), start + 300 * MIN)).toEqual([])
})

test('averages cover the last hour', () => {
  const list = every(10, 10, 45)
  expect(statsFor(list, end(list))).toMatchObject({ count: 6, averageGap: 10 * MIN, averageLength: 45_000 })
})

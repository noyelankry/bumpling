import { currentSession, statsFor, type Contraction } from '../lib/contractionRules'

const MIN = 60_000
const start = Date.UTC(2027, 0, 1)
const every = (minutes: number, count: number, seconds = 60): Contraction[] =>
  Array.from({ length: count }, (_, i) => ({ id: `${i}`, start: start + i * minutes * MIN, end: start + i * minutes * MIN + seconds * 1000 }))
const end = (list: Contraction[]) => list[list.length - 1].start + MIN

test('a two hour break starts over', () => {
  const list = [...every(5, 3), { id: 'new', start: start + 180 * MIN, end: start + 181 * MIN }]
  expect(currentSession(list, start + 182 * MIN).map(c => c.id)).toEqual(['new'])
  expect(currentSession(every(5, 3), start + 300 * MIN)).toEqual([])
})

test('averages cover the last hour', () => {
  const list = every(10, 10, 45)
  expect(statsFor(list, end(list))).toMatchObject({ count: 6, averageGap: 10 * MIN, averageLength: 45_000 })
})

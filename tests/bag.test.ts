import { bagItems, isPacked, leftToPack, SUGGESTED } from '../lib/bagItems'
import en from '../lib/i18n/locales/en/bag.json'

const all = Object.values(SUGGESTED).flat()

test('every suggestion has a name, a unique id, and no name is left over', () => {
  expect(new Set(all).size).toBe(all.length)
  expect(Object.keys(en.items).sort()).toEqual([...all].sort())
  expect(Object.keys(en.notes).filter(id => !all.includes(id as never))).toEqual([])
})

test('starts with the suggestions, and keeps their changes and additions', () => {
  expect(bagItems([]).map(i => i.id)).toEqual(all)
  const items = bagItems([
    { id: 'hat', section: 'baby', title: null, status: 'packed' },
    { id: 'own-2', section: 'baby', title: 'Teddy', status: 'todo' },
    { id: 'retired', section: 'baby', title: null, status: 'packed' },
    { id: 'own-1', section: 'gone', title: 'Book', status: 'todo' },
  ])
  expect(items.find(i => i.id === 'hat')?.status).toBe('packed')
  expect(items.filter(i => i.title).map(i => [i.title, i.section])).toEqual([['Book', 'mom'], ['Teddy', 'baby']])
  expect(items).toHaveLength(all.length + 2)
})

test('last-minute and unneeded things are not counted as left to pack', () => {
  const rows = Object.entries(SUGGESTED).flatMap(([section, ids]) => ids.map(id => ({ id, section, title: null, status: (section === 'last' ? 'todo' : id === 'pads' ? 'hidden' : 'packed') as 'todo' | 'hidden' | 'packed' })))
  expect(leftToPack(bagItems(rows))).toBe(0)
  expect(leftToPack(bagItems(rows.slice(1)))).toBe(1)
})

test('a bag is packed only when something is in it and nothing is left', () => {
  const item = (status: 'todo' | 'packed' | 'hidden') => ({ id: 'hat', section: 'baby' as const, title: null, status })
  expect([['packed', 'hidden'], ['packed', 'todo'], ['hidden'], []].map(all => isPacked(all.map(s => item(s as 'todo'))))).toEqual([true, false, false, false])
})

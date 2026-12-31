import { legalSections } from '../lib/legalText'
import en from '../lib/i18n/locales/en/legal.json'
import he from '../lib/i18n/locales/he/legal.json'

test('headings and bullets are told apart, and direction marks stay', () => {
  expect(legalSections('Intro.\n\nTitle\nText.\n• One\n\u200f• Two')).toEqual([
    { heading: undefined, lines: [{ text: 'Intro.', bullet: false }] },
    { heading: 'Title', lines: [{ text: 'Text.', bullet: false }, { text: 'One', bullet: true }, { text: '\u200fTwo', bullet: true }] },
  ])
})

test.each(['privacyPolicyBody', 'termsOfServiceBody'] as const)('%s has the same layout in both languages', key => {
  const layout = (body: string) => legalSections(body).map(s => [!!s.heading, s.lines.map(l => l.bullet)])
  expect(layout(he[key])).toEqual(layout(en[key]))
  expect(legalSections(en[key]).slice(1).every(s => s.heading && s.heading.length < 60)).toBe(true)
})

test('nothing calls itself a draft', () => {
  expect(JSON.stringify(en)).not.toMatch(/draft/i)
  expect(JSON.stringify(he)).not.toContain('טיוטה')
})

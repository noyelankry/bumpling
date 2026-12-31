import fs from 'fs'
import path from 'path'

const root = path.join(__dirname, '../lib/i18n/locales')
const plural = /_(zero|one|two|few|many|other)$/

function keys(value: unknown, at = ''): string[] {
  if (typeof value !== 'object' || value === null) return [at.replace(plural, '')]
  return Object.entries(value).flatMap(([key, inner]) => keys(inner, `${at}.${key}`))
}

test.each(fs.readdirSync(path.join(root, 'en')))('%s has the same texts in both languages', file => {
  const read = (language: string) => [...new Set(keys(JSON.parse(fs.readFileSync(path.join(root, language, file), 'utf8'))))].sort()
  expect(read('he')).toEqual(read('en'))
})

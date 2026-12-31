import { fetchWithLimit, hasTimeLimit, SIGN_IN_LIMIT_MS } from '../lib/timeLimit'

const real = global.fetch
afterEach(() => { global.fetch = real; jest.useRealTimers() })

test('only signing in has a time limit', () => {
  expect(hasTimeLimit('https://x.co/auth/v1/token?grant_type=password')).toBe(true)
  expect(hasTimeLimit('https://x.co/auth/v1/signup')).toBe(true)
  expect(hasTimeLimit('https://x.co/auth/v1/token?grant_type=refresh_token')).toBe(false)
  expect(hasTimeLimit('https://x.co/storage/v1/object/note-photos/a.jpg')).toBe(false)
  expect(hasTimeLimit('https://x.co/rest/v1/care_items')).toBe(false)
})

test('a login that is never answered fails instead of waiting forever', async () => {
  jest.useFakeTimers()
  jest.spyOn(console, 'error').mockImplementation(() => {})
  global.fetch = jest.fn((_url, init) => new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(new Error('Aborted')))
  })) as typeof fetch
  const { supabase } = require('../lib/supabase')
  const login = supabase.auth.signInWithPassword({ email: 'a@b.co', password: 'password1' })
  await jest.advanceTimersByTimeAsync(SIGN_IN_LIMIT_MS + 100)
  const { error } = await login
  const { authProblem } = require('../lib/authProblem')
  const { default: i18next } = require('../lib/i18n')
  expect(authProblem(error)).toBe(i18next.t('auth:problem.noConnection'))
})

test('an answer in time is passed on', async () => {
  global.fetch = jest.fn(async () => ({ ok: true })) as unknown as typeof fetch
  await expect(fetchWithLimit('https://x.co/auth/v1/user')).resolves.toEqual({ ok: true })
})

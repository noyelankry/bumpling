const mockCalls: { action: string; values: any }[] = []
let mockStored: Record<string, any> | null

jest.mock('../lib/session', () => ({ currentUserId: async () => 'u1', lastUserId: async () => 'u1', orWhenOffline: (work: unknown) => work }))
jest.mock('../lib/phonePregnancy', () => ({ rememberPregnancy: async () => {} }))
jest.mock('../lib/supabase', () => {
  const query = (table: string) => {
    let result: any = { data: null, error: null }
    const chain: any = {
      select: () => chain, eq: () => chain, in: () => chain, retry: () => chain,
      maybeSingle: async () => ({ data: { id: 'p1', lmp_date: '2026-06-16', catchup_done: true, booked_done: true }, error: null }),
      update: (values: any) => { mockCalls.push({ action: 'update', values }); result = { data: mockStored ? [{ ...mockStored, ...values }] : [], error: null }; return chain },
      upsert: (values: any) => { mockCalls.push({ action: 'upsert', values }); result = { data: null, error: null }; return chain },
      then: (done: any) => Promise.resolve(result).then(done),
    }
    return chain
  }
  return { supabase: { from: query } }
})

import { markDone, saveVisitNotes, scheduleItem } from '../lib/carePlan'

const item = { id: 'cvs', title: 'CVS', windowStartWeek: 11, windowEndWeek: 13, bookingLeadDays: 10 }
beforeEach(() => {
  mockCalls.length = 0
  mockStored = { id: 'cvs', title: 'CVS', window_start_week: 11, window_end_week: 13, booking_lead_days: 10, visit_notes: 'from the other phone', done: false, skipped: false, custom: false }
})

test('marking done sends nothing else, and keeps notes added on another phone', async () => {
  const [saved] = await markDone([item], 'cvs')
  expect(mockCalls.map(c => [c.action, Object.keys(c.values)])).toEqual([['update', ['done', 'done_at']]])
  expect(saved).toMatchObject({ done: true, visitNotes: 'from the other phone' })
})

test('notes and dates send only themselves', async () => {
  await saveVisitNotes([item], 'cvs', ' all good ')
  await scheduleItem([item], 'cvs', { title: 'CVS', date: new Date(2026, 8, 10) })
  expect(mockCalls[0].values).toEqual({ visit_notes: 'all good' })
  expect(mockCalls[1].values).toEqual({ title: 'CVS', scheduled_at: '2026-09-10T00:00:00.000Z', scheduled_time_label: null, location: null, prep_note: null })
})

test('an item the server does not have yet is added whole', async () => {
  mockStored = null
  await markDone([item], 'cvs')
  expect(mockCalls.map(c => c.action)).toEqual(['update', 'upsert'])
  expect(mockCalls[1].values[0]).toMatchObject({ id: 'cvs', pregnancy_id: 'p1', done: true })
})

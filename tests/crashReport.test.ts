import { describeCrash, reportCrash, watchForCrashes } from '../lib/crashReport'

test('keeps where it broke', () => {
  const error = new TypeError("Cannot read property 'week' of undefined")
  error.stack = `TypeError: ${error.message}\n    at Plan (address at main.jsbundle:1:200)\n    at https://x.co/app.js?token=abc:1:300`
  expect(describeCrash(error)).toEqual({
    error_name: 'TypeError',
    error_message: "Cannot read property 'week' of undefined",
    error_stack: 'at Plan (address at main.jsbundle:1:200)\nat https://x.co/app.js:1:300',
  })
})

test('never repeats what she wrote', () => {
  const error = new Error('could not save "bleeding\nat night"')
  const report = JSON.stringify(describeCrash(error))
  expect(report).not.toContain('bleeding')
  expect(report).not.toContain('night')
})

test('copes with anything that can be thrown', () => {
  for (const thrown of [undefined, null, 'text', { a: 1 }]) expect(describeCrash(thrown).error_message).toBe('')
})

describe('in the released app', () => {
  const real = global.fetch
  const calls = () => (global.fetch as jest.Mock).mock.calls.filter(([url]) => String(url).includes('/rpc/report_crash'))
  beforeEach(() => { (globalThis as any).__DEV__ = false; global.fetch = jest.fn(async () => new Response(null, { status: 204 })) as typeof fetch })
  afterEach(() => { (globalThis as any).__DEV__ = true; global.fetch = real })

  test('the same crash is sent once, with nothing that says whose it is', async () => {
    const error = new TypeError('x is not a function')
    await reportCrash(error)
    await reportCrash(error)
    expect(calls()).toHaveLength(1)
    expect(Object.keys(JSON.parse(calls()[0][1].body)).sort()).toEqual(['app_version', 'error_message', 'error_name', 'error_stack', 'phone_system'])
  })

  test('no connection causes no second error', async () => {
    global.fetch = jest.fn(async () => { throw new Error('offline') }) as typeof fetch
    await expect(reportCrash(new RangeError('bad date'))).resolves.toBeUndefined()
  })

  test('a crash that closes the app is reported before it closes', async () => {
    const utils = (globalThis as any).ErrorUtils
    const closes = jest.fn(() => expect(calls()).toHaveLength(1))
    let handler: any
    ;(globalThis as any).ErrorUtils = { getGlobalHandler: () => closes, setGlobalHandler: (h: unknown) => { handler = h } }
    watchForCrashes()
    ;(globalThis as any).ErrorUtils = utils
    const error = new ReferenceError('y is not defined')
    handler(error, true)
    await new Promise(resolve => setTimeout(resolve, 100))
    expect(closes).toHaveBeenCalledWith(error, true)
  })
})

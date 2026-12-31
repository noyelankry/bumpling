// Tells us that the app crashed and where in the code, with nothing about who or what was entered.
import { Platform } from 'react-native'
import { supabase } from './supabase'
import { appVersion } from './support'

const sent = new Set<string>()

/** Only the phone's own wording. Any other message could quote something she wrote. */
const OWN_WORDING = ['TypeError', 'ReferenceError', 'RangeError']

/** A place in the code, ending in line and column numbers. */
const FRAME = /^(at .+|.*@.+)(:\d+:\d+|native)\)?$/

export function describeCrash(error: unknown) {
  const { name = 'Error', message = '', stack = '' } = error instanceof Error ? error : {}
  const frames = (message ? stack.split(message).join('') : stack).split('\n').map(line => line.trim()).filter(line => FRAME.test(line))
  return {
    error_name: name.slice(0, 60),
    error_message: OWN_WORDING.includes(name) ? message.slice(0, 300) : '',
    error_stack: frames.slice(0, 20).join('\n').replace(/[?#][^\s:)]*/g, '').slice(0, 3000),
  }
}

export async function reportCrash(error: unknown): Promise<void> {
  try {
    const crash = describeCrash(error)
    const key = JSON.stringify(crash)
    if (__DEV__ || sent.has(key)) return
    sent.add(key)
    await supabase.rpc('report_crash', { ...crash, app_version: appVersion(), phone_system: `${Platform.OS} ${Platform.Version ?? ''}`.trim() })
  } catch {
    // A failed report must never cause a second problem.
  }
}

const SEND_LIMIT_MS = 2000

/** For errors outside drawing a screen, which close the app: a moment to send the report first. */
export function watchForCrashes(): void {
  const utils = (globalThis as any).ErrorUtils
  if (__DEV__ || Platform.OS === 'web' || !utils) return
  const before = utils.getGlobalHandler()
  utils.setGlobalHandler((error: unknown, isFatal?: boolean) => {
    const wait = new Promise(resolve => setTimeout(resolve, SEND_LIMIT_MS))
    Promise.race([reportCrash(error), wait]).finally(() => before(error, isFatal))
  })
}

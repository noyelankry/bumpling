// Push is native-only; these keep the web build from loading expo-notifications.
import type { PushStatus } from './pushNotifications'

export type { PushStatus }

export async function getPushStatus(): Promise<PushStatus> { return 'unsupported' }
export async function registerPushToken(): Promise<boolean> { return false }
export async function askForNotifications(): Promise<PushStatus> { return 'unsupported' }
export async function enablePush(): Promise<{ status: PushStatus; registered: boolean }> {
  return { status: 'unsupported', registered: false }
}
export async function unregisterPushToken(): Promise<void> {}
export function usePushNotifications(_userId: string | null | undefined, _language: string) {}

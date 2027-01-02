// Reminders are native-only; these keep the web build from loading expo-notifications.
import { currentRole } from './carePlan'
import { DEFAULT_REMINDERS, PARTNER_REMINDERS, type ReminderSettings } from './reminderPlan'

export const remindersSupported = false

export async function loadReminderSettings(): Promise<ReminderSettings> { return (await currentRole()) === 'partner' ? PARTNER_REMINDERS : DEFAULT_REMINDERS }
export async function saveReminderSettings(_settings: ReminderSettings): Promise<void> {}
export function syncReminders(): void {}
export function useReminderSync(_userId: string | null | undefined, _language: string) {}

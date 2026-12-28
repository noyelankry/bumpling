// Reminders are native-only; these keep the web build from loading expo-notifications.
import { DEFAULT_REMINDERS, type ReminderSettings } from './reminderPlan'

export const remindersSupported = false

export async function loadReminderSettings(): Promise<ReminderSettings> { return DEFAULT_REMINDERS }
export async function saveReminderSettings(_settings: ReminderSettings): Promise<void> {}
export function syncReminders(): void {}
export function useReminderSync(_userId: string | null | undefined, _language: string) {}

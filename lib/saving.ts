// Every change goes through here, so one the server refused never looks like it worked.
import i18next from './i18n'
import { showAlert } from './alert'
import { allowDevBypass } from './devBypass'

/** Throws if the server refused the request, or it never got there. */
export async function confirmed(request: PromiseLike<{ error: unknown }>): Promise<void> {
  const { error } = await request
  if (error) throw error
}

/** For a change with no account to save it to: only the preview, which has no server, may carry on. */
export function requireAccount(): void {
  if (!allowDevBypass) throw new Error('no-account')
}

/** Runs a change. If it fails, says so and resolves to null, and the screen should stay as it was. */
export async function tryChange<T>(change: Promise<T>): Promise<T | null> {
  try {
    return await change
  } catch {
    showAlert(i18next.t('common:changeFailedTitle'), i18next.t('common:changeFailedBody'))
    return null
  }
}

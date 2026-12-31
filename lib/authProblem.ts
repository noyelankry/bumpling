// The server's sign-in errors are technical and only in English, so each one is said in our own words.
import { isAuthRetryableFetchError, type AuthError } from '@supabase/supabase-js'
import i18next from './i18n'

export const MIN_PASSWORD_LENGTH = 8

export function authProblem(error: AuthError): string {
  return i18next.t(`auth:${problemKey(error)}`)
}

function problemKey(error: AuthError) {
  if (isAuthRetryableFetchError(error) && !error.status) return 'problem.noConnection'
  if (error.status === 429) return 'forgot.tooSoon'
  switch (error.code) {
    case 'invalid_credentials': return 'problem.wrongLogin'
    case 'email_not_confirmed': return 'problem.notConfirmed'
    case 'user_already_exists':
    case 'email_exists': return 'problem.emailTaken'
    case 'email_address_invalid':
    case 'validation_failed': return 'problem.checkDetails'
    case 'weak_password': return 'problem.weakPassword'
    case 'same_password': return 'problem.samePassword'
    default: return 'problem.failed'
  }
}

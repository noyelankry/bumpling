// Signing in must not wait forever on a connection that never answers.
export const SIGN_IN_LIMIT_MS = 20_000

const LIMITED = ['/auth/v1/', '/rpc/username_available', '/rpc/redeem_pregnancy_invite', '/consent_logs']

/** A renewed session whose answer never arrives could sign her out, so that request keeps waiting. */
export function hasTimeLimit(url: string): boolean {
  return LIMITED.some(part => url.includes(part)) && !url.includes('grant_type=refresh_token')
}

export const fetchWithLimit: typeof fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  if (!hasTimeLimit(url) || init?.signal) return fetch(input, init)
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(), SIGN_IN_LIMIT_MS)
  try {
    return await fetch(input, { ...init, signal: stop.signal })
  } finally {
    clearTimeout(timer)
  }
}

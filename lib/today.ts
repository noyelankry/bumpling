// The current day, kept fresh while the app stays open or waits in the background.
import { useSyncExternalStore } from 'react'
import { AppState } from 'react-native'

// Noon, so counting whole days from a midnight date survives clock changes.
function noonToday(): Date {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12)
}

let current = noonToday()

/** Same Date object all day, so it's safe in dependency lists. */
export function today(): Date {
  const noon = noonToday()
  if (noon.getTime() !== current.getTime()) current = noon
  return current
}

function subscribe(onChange: () => void) {
  let timer: ReturnType<typeof setTimeout>
  // Timers pause in the background, so returning to the app re-checks and re-arms.
  const check = () => {
    onChange()
    clearTimeout(timer)
    const now = new Date()
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
    timer = setTimeout(check, midnight.getTime() - now.getTime() + 500)
  }
  check()
  const appState = AppState.addEventListener('change', state => { if (state === 'active') check() })
  return () => { clearTimeout(timer); appState.remove() }
}

/** Re-renders the screen when the day changes. */
export function useToday(): Date {
  return useSyncExternalStore(subscribe, today, today)
}

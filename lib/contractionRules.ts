// Pure timing math, no app imports. The app adds no thresholds of its own: only the doctor's numbers are ever compared.
export type Contraction = { id: string; start: number; end: number | null }

/** The doctor's numbers: contractions `everyMin` apart, lasting `lastSec` (0 = any length), for `forMin`. */
export type Rule = { everyMin: number; lastSec: number; forMin: number }

/** `doctorRule` is set only if she turned the reminder on. */
export type ContractionPlan = { doctorNotes: string; doctorRule: Rule | null; wardPhone: string }

export const EMPTY_PLAN: ContractionPlan = { doctorNotes: '', doctorRule: null, wardPhone: '' }

const MIN = 60_000
const HOUR = 60 * MIN
const SESSION_GAP_MS = 2 * HOUR

const byStart = (a: Contraction, b: Contraction) => a.start - b.start

/** Splits off the current run: everything since the last break of two hours or more. */
export function currentSession(all: Contraction[], now: number): Contraction[] {
  const sorted = [...all].sort(byStart)
  const last = sorted[sorted.length - 1]
  if (!last || (last.end !== null && now - last.start >= SESSION_GAP_MS)) return []
  let from = sorted.length - 1
  while (from > 0 && sorted[from].start - sorted[from - 1].start < SESSION_GAP_MS) from--
  return sorted.slice(from)
}

function median(values: number[]): number {
  const v = [...values].sort((a, b) => a - b)
  const mid = v.length >> 1
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2
}

const gaps = (list: Contraction[]) => list.slice(1).map((c, i) => c.start - list[i].start)
const lengths = (list: Contraction[]) => list.filter(c => c.end !== null).map(c => c.end! - c.start)

// Medians and a little slack, so one missed or late tap can't hide a real pattern.
function matchesAt(session: Contraction[], index: number, rule: Rule): boolean {
  const every = rule.everyMin * MIN
  const last = session[index].start
  let from = index
  while (from > 0 && session[from].start - session[from - 1].start <= every * 3 && session[from].start > last - rule.forMin * MIN) from--
  const run = session.slice(from, index + 1)
  if (run.length < 3 || last - run[0].start < rule.forMin * MIN - every) return false
  if (median(gaps(run)) > every + MIN / 2) return false
  const lasting = lengths(run)
  return !rule.lastSec || (lasting.length > 0 && median(lasting) >= rule.lastSec * 1000 * 0.75)
}

/** Once a run has reached the numbers it counts as reached, even if contractions then ease off. */
export function hasReached(all: Contraction[], rule: Rule | null, now: number): boolean {
  const session = currentSession(all, now)
  return !!rule && session.some((_, i) => matchesAt(session, i, rule))
}

export type Stats = { lastStart: number | null; count: number; averageGap: number | null; averageLength: number | null }

/** `count` and the averages cover the last hour, so they follow labor as it changes. */
export function statsFor(all: Contraction[], now: number): Stats {
  const session = currentSession(all, now)
  const recent = session.filter(c => c.start >= now - HOUR)
  const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null)
  return {
    lastStart: session.length ? session[session.length - 1].start : null,
    count: recent.length,
    averageGap: mean(gaps(recent)),
    averageLength: mean(lengths(recent)),
  }
}

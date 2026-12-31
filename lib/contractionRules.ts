// Pure timing math, no app imports. It only describes what was timed, and never compares it with any threshold.
export type Contraction = { id: string; start: number; end: number | null }

export type ContractionPlan = { doctorNotes: string; wardPhone: string }

export const EMPTY_PLAN: ContractionPlan = { doctorNotes: '', wardPhone: '' }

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

const gaps = (list: Contraction[]) => list.slice(1).map((c, i) => c.start - list[i].start)
const lengths = (list: Contraction[]) => list.filter(c => c.end !== null).map(c => c.end! - c.start)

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

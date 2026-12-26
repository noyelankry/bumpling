// Pure timing rules, no app imports. Sources: OHSU "When to come to the hospital", NHS "Signs that labour has begun".
export type Contraction = { id: string; start: number; end: number | null }

/** Contractions `everyMin` apart, lasting `lastSec` (0 = any length), for `forMin`. */
export type Rule = { everyMin: number; lastSec: number; forMin: number }

export type ContractionPlan = {
  firstBirth: boolean | null
  multiples: boolean
  highRisk: boolean
  previousCesarean: boolean
  doctorRule: Rule | null
  wardPhone: string
  doctorNotes: string
}

export const EMPTY_PLAN: ContractionPlan = {
  firstBirth: null, multiples: false, highRisk: false, previousCesarean: false,
  doctorRule: null, wardPhone: '', doctorNotes: '',
}

const FIRST_BIRTH_RULE: Rule = { everyMin: 5, lastSec: 60, forMin: 60 }
const LATER_BIRTH_RULE: Rule = { everyMin: 10, lastSec: 0, forMin: 60 }

export const LONG_CONTRACTION_MS = 2 * 60_000
const TERM_DAYS = 37 * 7
const MIN = 60_000
const HOUR = 60 * MIN
const SESSION_GAP_MS = 2 * HOUR

export type Guidance =
  | { kind: 'firstSigns'; reason: 'preterm' | 'condition' }
  | { kind: 'rule'; source: 'doctor' | 'general'; rule: Rule }

/** `gestationDays` is null when unknown. Before 37 weeks outranks even the doctor's numbers. */
export function guidanceFor(plan: ContractionPlan, gestationDays: number | null): Guidance {
  if (gestationDays !== null && gestationDays < TERM_DAYS) return { kind: 'firstSigns', reason: 'preterm' }
  if (plan.doctorRule) return { kind: 'rule', source: 'doctor', rule: plan.doctorRule }
  if (plan.multiples || plan.highRisk || plan.previousCesarean) return { kind: 'firstSigns', reason: 'condition' }
  // Unanswered counts as a later birth, which prompts her sooner.
  return { kind: 'rule', source: 'general', rule: plan.firstBirth ? FIRST_BIRTH_RULE : LATER_BIRTH_RULE }
}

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

export type Status =
  | { kind: 'empty' }
  | { kind: 'tracking' }
  | { kind: 'firstSigns' }
  | { kind: 'matched'; at: number }
  | { kind: 'urgent'; reason: 'long' | 'frequent' }

/** Once a run has matched it stays matched: contractions easing off shouldn't cancel the advice to go in. */
export function statusFor(all: Contraction[], guidance: Guidance, now: number): Status {
  const session = currentSession(all, now)
  if (!session.length) return { kind: 'empty' }

  const lastHour = session.filter(c => c.start >= now - HOUR)
  if (lastHour.some(c => (c.end ?? now) - c.start > LONG_CONTRACTION_MS)) return { kind: 'urgent', reason: 'long' }
  if (lastHour.some((c, i) => lastHour[i + 5] && lastHour[i + 5].start - c.start <= 10 * MIN)) return { kind: 'urgent', reason: 'frequent' }

  if (guidance.kind === 'firstSigns') return { kind: 'firstSigns' }
  const hit = session.findIndex((_, i) => matchesAt(session, i, guidance.rule))
  return hit < 0 ? { kind: 'tracking' } : { kind: 'matched', at: session[hit].start }
}

export type Stats = { lastStart: number | null; lastLength: number | null; averageGap: number | null; averageLength: number | null }

/** Averages cover the last hour, so they follow labor as it changes. */
export function statsFor(all: Contraction[], now: number): Stats {
  const session = currentSession(all, now)
  const recent = session.filter(c => c.start >= now - HOUR)
  const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null)
  const done = lengths(session)
  return {
    lastStart: session.length ? session[session.length - 1].start : null,
    lastLength: done.length ? done[done.length - 1] : null,
    averageGap: mean(gaps(recent)),
    averageLength: mean(lengths(recent)),
  }
}

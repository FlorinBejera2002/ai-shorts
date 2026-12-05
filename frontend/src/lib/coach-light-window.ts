/*
 * The sun window title of the coach's light controls: which window a time of day
 * needs on the chosen date, or why it has none. Pure; the caller formats the
 * instants in the city's time zone and picks the window's kind.
 */
import type { SunWindowKind } from './filming-day'
import type { LightCheck } from './filming-schedule'

export type CoachWindowTitle =
  /** Indoor or daytime light: the coach shows no window. */
  | { status: 'none' }
  /** No date is chosen, so the sun windows are unknown. */
  | { status: 'no_date' }
  /** The date has no window of this kind, such as a polar day or night. */
  | { status: 'missing' }
  | { status: 'window'; kind: SunWindowKind; start: Date; end: Date; steady: boolean }

/** The title for a light check; `kind` is the sun window of the chosen time of day, if it has one. */
export function coachWindowTitle(check: LightCheck, kind: SunWindowKind | undefined): CoachWindowTitle {
  if (check.status === 'not_needed') return { status: 'none' }
  if (check.status === 'no_date') return { status: 'no_date' }
  if (check.status === 'missing') return { status: 'missing' }
  if (!kind) return { status: 'none' }
  return { status: 'window', kind, start: check.window.start, end: check.window.end, steady: check.steady }
}

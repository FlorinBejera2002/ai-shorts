import type { SunDay } from './sun-position'

/*
 * The light events of a filming day in time order, ready to show as titles:
 * sunrise and sunset are instants, the light windows span a time range.
 */

export type DaylightKind = 'sunrise' | 'sunset' | 'golden' | 'blue' | 'night'

export type DaylightEvent = { kind: DaylightKind; start: Date; end?: Date }

/** Every light event the date has, earliest first. A date without an event (polar day) gives none for it. */
export function daylightEvents(sun: SunDay): DaylightEvent[] {
  const events: DaylightEvent[] = []
  if (sun.sunrise) events.push({ kind: 'sunrise', start: sun.sunrise })
  if (sun.sunset) events.push({ kind: 'sunset', start: sun.sunset })
  const windows: [DaylightKind, { start: Date; end: Date } | null][] = [
    ['golden', sun.goldenMorning],
    ['golden', sun.goldenEvening],
    ['blue', sun.blueMorning],
    ['blue', sun.blueEvening],
    ['night', sun.night]
  ]
  for (const [kind, window] of windows) {
    if (window) events.push({ kind, start: window.start, end: window.end })
  }
  return events.sort((a, b) => a.start.getTime() - b.start.getTime())
}

import { type CityId, SHOOT_CATALOG, type TimeOfDay } from './shoot'
import { type SunDay, type SunLocation, type TimeWindow, azimuthChange, sunDay } from './sun-position'

/*
 * The light a filming day can offer. The date and city come from the brief;
 * the sun is computed here on the client and never sent to the server.
 */

/** A sun turns through this many degrees over a window and still counts as one setting. */
export const AZIMUTH_TOLERANCE_DEGREES = 15

export type ShootDate = { date: string; cityId: CityId }

/** The sun of one date at one place. */
export type Daylight = { location: SunLocation; sun: SunDay }

/** What a scene's light needs from the day. */
export type LightCheck =
  /** Indoor or daytime light: no sun window is needed. */
  | { status: 'not_needed' }
  /** A window is needed but no date is chosen yet. */
  | { status: 'no_date' }
  /** The chosen date has no window of this kind, such as a polar day or night. */
  | { status: 'missing' }
  | {
      status: 'fits'
      window: TimeWindow
      /** Degrees the sun turns through during the window. */
      azimuthChangeDegrees: number
      /** False when the sun turns through more than the tolerance. */
      steady: boolean
    }

/** The sun of the filming day, or null when there is no date or the city is unknown. */
export function filmingDaylight(day: ShootDate | null): Daylight | null {
  const city = SHOOT_CATALOG.cities.find((candidate) => candidate.id === day?.cityId)
  if (!day || !city) return null
  const location = { latitude: city.lat, longitude: city.lon, timeZone: city.timezone }
  const sun = sunDay(location, day.date)
  return sun ? { location, sun } : null
}

/** The sun window a light needs. Blue hour falls in the evening when the date has one, otherwise in the morning. */
function windowNeeded(timeOfDay: TimeOfDay, sun: SunDay): TimeWindow | null {
  switch (timeOfDay) {
    case 'golden_morning':
      return sun.goldenMorning
    case 'golden_evening':
      return sun.goldenEvening
    case 'blue_hour':
      return sun.blueEvening ?? sun.blueMorning
    case 'night':
      return sun.night
    case 'indoor':
    case 'day':
      return null
  }
}

const SUN_LIGHTS: readonly TimeOfDay[] = ['golden_morning', 'golden_evening', 'blue_hour', 'night']

export function lightCheck(timeOfDay: TimeOfDay, daylight: Daylight | null): LightCheck {
  if (!SUN_LIGHTS.includes(timeOfDay)) return { status: 'not_needed' }
  if (!daylight) return { status: 'no_date' }
  const window = windowNeeded(timeOfDay, daylight.sun)
  if (!window) return { status: 'missing' }
  const degrees = azimuthChange(daylight.location, window)
  return { status: 'fits', window, azimuthChangeDegrees: degrees, steady: degrees <= AZIMUTH_TOLERANCE_DEGREES }
}

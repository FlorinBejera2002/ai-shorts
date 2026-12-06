/*
 * Sun position for planning a shoot: NOAA's solar equations (after Meeus),
 * evaluated at each instant, so sunrise, sunset and the light windows match a
 * published solar calculator for the same place and date. Runs in the browser
 * only; the server never computes the sun.
 *
 * Conventions
 * - Altitude is the centre of the sun above the geometric horizon, in degrees,
 *   without atmospheric refraction.
 * - Azimuth is measured clockwise from north (0 = north, 90 = east).
 * - Sunrise and sunset are where the altitude is -0.833 degrees (refraction and
 *   the sun's radius), as NOAA and timeanddate.com use.
 * - Golden light: altitude between -4 and +6 degrees. Blue light: -6 to -4.
 *   Night: below -6.
 * - Morning windows are the sun rising through their thresholds; evening windows
 *   are the sun setting through them. A window that the date does not have
 *   (polar day or night) is null.
 * - Times are instants (Date). Show them in the place's time zone with formatLocalTime.
 */

export type SunLocation = {
  latitude: number
  longitude: number
  /** IANA time zone of the place, such as Europe/Bucharest. */
  timeZone: string
}

export type SunPosition = { altitude: number; azimuth: number }

export type TimeWindow = { start: Date; end: Date }

export type SunDay = {
  sunrise: Date | null
  sunset: Date | null
  solarNoon: Date
  goldenMorning: TimeWindow | null
  goldenEvening: TimeWindow | null
  blueMorning: TimeWindow | null
  blueEvening: TimeWindow | null
  /** The dark period that starts on the date, ending at the next morning's blue hour. */
  night: TimeWindow | null
}

const SUNRISE_ALTITUDE = -0.833
const GOLDEN_LOW = -4
const GOLDEN_HIGH = 6
const BLUE_LOW = -6

const RADIAN = Math.PI / 180
const MS_PER_MINUTE = 60_000
const MS_PER_HOUR = 60 * MS_PER_MINUTE
const MS_PER_DAY = 24 * MS_PER_HOUR
/** Julian day of the Unix epoch, and of the J2000 epoch. */
const JULIAN_DAY_AT_UNIX_EPOCH = 2440587.5
const JULIAN_DAY_J2000 = 2451545
const DAYS_PER_CENTURY = 36525

/** The altitude is sampled this often to find where it crosses a threshold. */
const SCAN_STEP_MS = 5 * MS_PER_MINUTE
/** Crossings are narrowed down to this precision. */
const REFINE_PRECISION_MS = 1000

type Crossing = { at: number; threshold: number; rising: boolean }

type SolarGeometry = {
  /** Radians. */
  declination: number
  /** Minutes. */
  equationOfTime: number
}

function normalizeDegrees(degrees: number): number {
  return ((degrees % 360) + 360) % 360
}

/** The sun's declination and the equation of time, from NOAA's low-precision series. */
function solarGeometry(instant: number): SolarGeometry {
  const centuries = (instant / MS_PER_DAY + JULIAN_DAY_AT_UNIX_EPOCH - JULIAN_DAY_J2000) / DAYS_PER_CENTURY
  const meanLongitude = normalizeDegrees(280.46646 + centuries * (36000.76983 + centuries * 0.0003032))
  const meanAnomaly = (357.52911 + centuries * (35999.05029 - 0.0001537 * centuries)) * RADIAN
  const eccentricity = 0.016708634 - centuries * (0.000042037 + 0.0000001267 * centuries)
  const centre =
    Math.sin(meanAnomaly) * (1.914602 - centuries * (0.004817 + 0.000014 * centuries)) +
    Math.sin(2 * meanAnomaly) * (0.019993 - 0.000101 * centuries) +
    Math.sin(3 * meanAnomaly) * 0.000289
  const omega = (125.04 - 1934.136 * centuries) * RADIAN
  const apparentLongitude = (meanLongitude + centre - 0.00569 - 0.00478 * Math.sin(omega)) * RADIAN
  const meanObliquity =
    23 + (26 + (21.448 - centuries * (46.815 + centuries * (0.00059 - centuries * 0.001813))) / 60) / 60
  const obliquity = (meanObliquity + 0.00256 * Math.cos(omega)) * RADIAN
  const meanLongitudeRadians = meanLongitude * RADIAN
  const y = Math.tan(obliquity / 2) ** 2
  const equationBracket =
    y * Math.sin(2 * meanLongitudeRadians) -
    2 * eccentricity * Math.sin(meanAnomaly) +
    4 * eccentricity * y * Math.sin(meanAnomaly) * Math.cos(2 * meanLongitudeRadians) -
    0.5 * y * y * Math.sin(4 * meanLongitudeRadians) -
    1.25 * eccentricity * eccentricity * Math.sin(2 * meanAnomaly)
  return {
    declination: Math.asin(Math.sin(obliquity) * Math.sin(apparentLongitude)),
    equationOfTime: (4 * equationBracket) / RADIAN
  }
}

export function sunPositionAt(location: SunLocation, instant: Date): SunPosition {
  const time = instant.getTime()
  const { declination, equationOfTime } = solarGeometry(time)
  const utcMinutes = positiveModulo(time, MS_PER_DAY) / MS_PER_MINUTE
  const trueSolarMinutes = utcMinutes + equationOfTime + 4 * location.longitude
  const hourAngle = (trueSolarMinutes / 4 - 180) * RADIAN
  const latitude = location.latitude * RADIAN
  const sinAltitude =
    Math.sin(latitude) * Math.sin(declination) +
    Math.cos(latitude) * Math.cos(declination) * Math.cos(hourAngle)
  const altitude = Math.asin(sinAltitude) / RADIAN
  // Measured from south, westward, as the usual astronomical formula gives it; add 180 to count from north.
  const fromSouth = Math.atan2(
    Math.sin(hourAngle),
    Math.cos(hourAngle) * Math.sin(latitude) - Math.tan(declination) * Math.cos(latitude)
  )
  return { altitude, azimuth: normalizeDegrees(fromSouth / RADIAN + 180) }
}

function positiveModulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor
}

/** Minutes east of UTC that the zone runs at this instant, daylight saving included. */
function zoneOffsetMs(instant: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric'
  }).formatToParts(new Date(instant))
  const field = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value)
  const wallClockAsUtc = Date.UTC(
    field('year'),
    field('month') - 1,
    field('day'),
    field('hour'),
    field('minute'),
    field('second')
  )
  return wallClockAsUtc - Math.floor(instant / 1000) * 1000
}

/** The instant of local midnight at the start of a calendar date. Day month and day overflow are allowed. */
function localMidnight(timeZone: string, year: number, month: number, day: number): number {
  const wallClock = Date.UTC(year, month - 1, day)
  const firstGuess = wallClock - zoneOffsetMs(wallClock, timeZone)
  return wallClock - zoneOffsetMs(firstGuess, timeZone)
}

function altitudeAt(location: SunLocation, instant: number): number {
  return sunPositionAt(location, new Date(instant)).altitude
}

/** Narrows a crossing between two samples down to REFINE_PRECISION_MS. */
function refineCrossing(location: SunLocation, from: number, to: number, threshold: number): number {
  const startsAbove = altitudeAt(location, from) > threshold
  let low = from
  let high = to
  while (high - low > REFINE_PRECISION_MS) {
    const middle = (low + high) / 2
    if (altitudeAt(location, middle) > threshold === startsAbove) low = middle
    else high = middle
  }
  return Math.round((low + high) / 2 / REFINE_PRECISION_MS) * REFINE_PRECISION_MS
}

const THRESHOLDS = [BLUE_LOW, GOLDEN_LOW, SUNRISE_ALTITUDE, GOLDEN_HIGH]

/** Every time the sun passes one of the light thresholds between two instants, in time order. */
function findCrossings(location: SunLocation, from: number, to: number): Crossing[] {
  const crossings: Crossing[] = []
  let sampleStart = from
  let altitudeStart = altitudeAt(location, sampleStart)
  while (sampleStart < to) {
    const sampleEnd = Math.min(sampleStart + SCAN_STEP_MS, to)
    const altitudeEnd = altitudeAt(location, sampleEnd)
    for (const threshold of THRESHOLDS) {
      if ((altitudeStart - threshold) * (altitudeEnd - threshold) >= 0) continue
      crossings.push({
        at: refineCrossing(location, sampleStart, sampleEnd, threshold),
        threshold,
        rising: altitudeEnd > altitudeStart
      })
    }
    sampleStart = sampleEnd
    altitudeStart = altitudeEnd
  }
  return crossings.sort((a, b) => a.at - b.at)
}

/** The first crossing of a threshold in a direction, at or after `after`, before `before`. */
function firstCrossing(
  crossings: Crossing[],
  threshold: number,
  rising: boolean,
  after: number,
  before = Infinity
): Crossing | undefined {
  return crossings.find(
    (crossing) =>
      crossing.threshold === threshold && crossing.rising === rising && crossing.at >= after && crossing.at < before
  )
}

function windowBetween(start: Crossing | undefined, end: Crossing | undefined): TimeWindow | null {
  if (!start || !end) return null
  return { start: new Date(start.at), end: new Date(end.at) }
}

/** The solar transit (sun due south) that falls nearest to a local time. */
function solarNoonNear(location: SunLocation, localTime: number): number {
  const utcDay = new Date(localTime)
  const utcDayStart = Date.UTC(utcDay.getUTCFullYear(), utcDay.getUTCMonth(), utcDay.getUTCDate())
  let minutes = 720 - 4 * location.longitude
  for (let pass = 0; pass < 2; pass++) {
    minutes = 720 - 4 * location.longitude - solarGeometry(utcDayStart + minutes * MS_PER_MINUTE).equationOfTime
  }
  let noon = utcDayStart + minutes * MS_PER_MINUTE
  while (noon - localTime > MS_PER_DAY / 2) noon -= MS_PER_DAY
  while (localTime - noon > MS_PER_DAY / 2) noon += MS_PER_DAY
  return noon
}

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

/**
 * The sun's events on a calendar date (YYYY-MM-DD) in the place's time zone.
 * Returns null for a malformed date.
 */
export function sunDay(location: SunLocation, date: string): SunDay | null {
  const match = DATE_PATTERN.exec(date)
  if (!match) return null
  const [year, month, day] = match.slice(1).map(Number) as [number, number, number]
  const dayStart = localMidnight(location.timeZone, year, month, day)
  const nextDayStart = localMidnight(location.timeZone, year, month, day + 1)
  // The night starting on this date ends the next morning, so the scan reaches into the day after.
  const crossings = findCrossings(location, dayStart, localMidnight(location.timeZone, year, month, day + 2))
  const sunriseCrossing = firstCrossing(crossings, SUNRISE_ALTITUDE, true, dayStart, nextDayStart)
  const sunsetCrossing = firstCrossing(crossings, SUNRISE_ALTITUDE, false, dayStart, nextDayStart)
  const blueMorningStart = firstCrossing(crossings, BLUE_LOW, true, dayStart, nextDayStart)
  const eveningGoldenStart = firstCrossing(crossings, GOLDEN_HIGH, false, dayStart, nextDayStart)
  const eveningBlueStart = firstCrossing(crossings, GOLDEN_LOW, false, dayStart, nextDayStart)
  const nightStart = firstCrossing(crossings, BLUE_LOW, false, dayStart, nextDayStart)
  const morningGoldenStart = firstCrossing(crossings, GOLDEN_LOW, true, dayStart, nextDayStart)
  return {
    sunrise: sunriseCrossing ? new Date(sunriseCrossing.at) : null,
    sunset: sunsetCrossing ? new Date(sunsetCrossing.at) : null,
    solarNoon: new Date(solarNoonNear(location, dayStart + 12 * MS_PER_HOUR)),
    goldenMorning: windowBetween(
      morningGoldenStart,
      morningGoldenStart && firstCrossing(crossings, GOLDEN_HIGH, true, morningGoldenStart.at)
    ),
    goldenEvening: windowBetween(
      eveningGoldenStart,
      eveningGoldenStart && firstCrossing(crossings, GOLDEN_LOW, false, eveningGoldenStart.at)
    ),
    blueMorning: windowBetween(
      blueMorningStart,
      blueMorningStart && firstCrossing(crossings, GOLDEN_LOW, true, blueMorningStart.at)
    ),
    blueEvening: windowBetween(
      eveningBlueStart,
      eveningBlueStart && firstCrossing(crossings, BLUE_LOW, false, eveningBlueStart.at)
    ),
    night: windowBetween(nightStart, nightStart && firstCrossing(crossings, BLUE_LOW, true, nightStart.at))
  }
}

/** The angle between the sun's azimuth at the start and at the end of a window, in degrees (0 to 180). */
export function azimuthChange(location: SunLocation, window: TimeWindow): number {
  const from = sunPositionAt(location, window.start).azimuth
  const to = sunPositionAt(location, window.end).azimuth
  const difference = Math.abs(from - to)
  return Math.min(difference, 360 - difference)
}

/** Clock time in the place's time zone, as HH:MM. */
export function formatLocalTime(instant: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).format(instant)
}

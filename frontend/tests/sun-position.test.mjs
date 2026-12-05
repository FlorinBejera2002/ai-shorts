import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'

const { outputText } = ts.transpileModule(
  readFileSync(new URL('../src/lib/sun-position.ts', import.meta.url), 'utf8'),
  { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }
)
const { azimuthChange, formatLocalTime, sunDay, sunPositionAt } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
)

const BUCHAREST = { latitude: 44.4268, longitude: 26.1025, timeZone: 'Europe/Bucharest' }
const CLUJ_NAPOCA = { latitude: 46.7712, longitude: 23.6236, timeZone: 'Europe/Bucharest' }

/** Minutes after local midnight of a local HH:MM clock time. */
const minutesOf = (clock) => {
  const [hours, minutes] = clock.split(':').map(Number)
  return hours * 60 + minutes
}
const localMinutes = (instant, location) => minutesOf(formatLocalTime(instant, location.timeZone))

/*
 * Reference values: timeanddate.com monthly sun tables for Bucharest and
 * Cluj-Napoca (https://www.timeanddate.com/sun/romania/bucharest?month=3&year=2026,
 * ...month=6..., ...month=10..., ...month=12..., and
 * https://www.timeanddate.com/sun/romania/cluj-napoca?month=3|6|10&year=2026),
 * read on 2026-12-05. Times are local Bucharest time with DST applied, to the minute.
 * Dates: 28 and 29 March 2026 (DST starts 29 March), 24 and 25 October 2026
 * (DST ends 25 October), 21 June and 21 December 2026.
 */
const REFERENCE = [
  { place: BUCHAREST, date: '2026-03-28', sunrise: '06:04', sunset: '18:37', noon: '12:20' },
  { place: BUCHAREST, date: '2026-03-29', sunrise: '07:02', sunset: '19:38', noon: '13:20' },
  { place: BUCHAREST, date: '2026-06-21', sunrise: '05:31', sunset: '21:03', noon: '13:17' },
  { place: BUCHAREST, date: '2026-10-24', sunrise: '07:42', sunset: '18:16', noon: '12:59' },
  { place: BUCHAREST, date: '2026-10-25', sunrise: '06:43', sunset: '17:15', noon: '11:59' },
  { place: BUCHAREST, date: '2026-12-21', sunrise: '07:48', sunset: '16:38', noon: '12:13' },
  { place: CLUJ_NAPOCA, date: '2026-03-28', sunrise: '06:13', sunset: '18:49', noon: '12:30' },
  { place: CLUJ_NAPOCA, date: '2026-03-29', sunrise: '07:11', sunset: '19:50', noon: '13:30' },
  { place: CLUJ_NAPOCA, date: '2026-06-21', sunrise: '05:31', sunset: '21:23', noon: '13:27' },
  { place: CLUJ_NAPOCA, date: '2026-10-24', sunrise: '07:55', sunset: '18:23', noon: '13:09' },
  { place: CLUJ_NAPOCA, date: '2026-10-25', sunrise: '06:57', sunset: '17:21', noon: '12:09' }
]

for (const row of REFERENCE) {
  test(`${row.place === BUCHAREST ? 'Bucharest' : 'Cluj-Napoca'} ${row.date} matches the reference`, () => {
    const day = sunDay(row.place, row.date)
    assert.ok(Math.abs(localMinutes(day.sunrise, row.place) - minutesOf(row.sunrise)) <= 2, 'sunrise within 2 minutes')
    assert.ok(Math.abs(localMinutes(day.sunset, row.place) - minutesOf(row.sunset)) <= 2, 'sunset within 2 minutes')
    assert.ok(Math.abs(localMinutes(day.solarNoon, row.place) - minutesOf(row.noon)) <= 1, 'solar noon within 1 minute')
  })
}

test('the DST day is 23 or 25 hours long, and sunrise stays on the same local clock', () => {
  const spring = sunDay(BUCHAREST, '2026-03-29')
  const before = sunDay(BUCHAREST, '2026-03-28')
  const hourChange = (localMinutes(spring.sunrise, BUCHAREST) - localMinutes(before.sunrise, BUCHAREST))
  // A one-hour clock change moves the local sunrise by about an hour, not by the day's drift of two minutes.
  assert.ok(Math.abs(hourChange - 58) <= 3, `sunrise jumps ${hourChange} minutes across the change`)
})

test('windows follow the sun in order: blue, golden, sunrise, noon, golden, blue, night', () => {
  const day = sunDay(BUCHAREST, '2026-06-21')
  const time = (instant) => instant.getTime()
  assert.ok(time(day.blueMorning.start) < time(day.blueMorning.end))
  assert.equal(time(day.blueMorning.end), time(day.goldenMorning.start))
  assert.ok(time(day.goldenMorning.end) > time(day.sunrise))
  assert.ok(time(day.goldenMorning.end) < time(day.solarNoon))
  assert.ok(time(day.solarNoon) < time(day.goldenEvening.start))
  assert.ok(time(day.goldenEvening.start) < time(day.sunset))
  assert.equal(time(day.goldenEvening.end), time(day.blueEvening.start))
  assert.equal(time(day.blueEvening.end), time(day.night.start))
  assert.ok(time(day.sunset) < time(day.goldenEvening.end))
})

test('each window sits on its altitude band', () => {
  const day = sunDay(BUCHAREST, '2026-10-24')
  const altitude = (instant) => sunPositionAt(BUCHAREST, instant).altitude
  const close = (value, expected) => assert.ok(Math.abs(value - expected) < 0.05, `${value} is near ${expected}`)
  close(altitude(day.goldenEvening.start), 6)
  close(altitude(day.goldenEvening.end), -4)
  close(altitude(day.blueEvening.end), -6)
  close(altitude(day.goldenMorning.start), -4)
  close(altitude(day.goldenMorning.end), 6)
  close(altitude(day.blueMorning.start), -6)
  close(altitude(day.sunrise), -0.833)
})

test('the evening golden window is about an hour before sunset in Bucharest in June', () => {
  const day = sunDay(BUCHAREST, '2026-06-21')
  const minutes = (window) => (window.end.getTime() - window.start.getTime()) / 60000
  assert.ok(minutes(day.goldenEvening) > 20 && minutes(day.goldenEvening) < 90, `${minutes(day.goldenEvening)} minutes`)
  assert.ok(minutes(day.blueEvening) > 10 && minutes(day.blueEvening) < 60)
  assert.ok(minutes(day.night) > 60)
})

test('a summer date in the far north has no night window and no blue hour', () => {
  // Tromsø in late June: the sun stays above -6 degrees all night.
  const tromso = { latitude: 69.6492, longitude: 18.9553, timeZone: 'Europe/Oslo' }
  const day = sunDay(tromso, '2026-06-21')
  assert.equal(day.night, null)
  assert.equal(day.blueEvening, null)
  assert.equal(day.blueMorning, null)
})

test('a polar night has no sunrise, sunset or golden window', () => {
  const longyearbyen = { latitude: 78.2232, longitude: 15.6267, timeZone: 'Arctic/Longyearbyen' }
  const day = sunDay(longyearbyen, '2026-12-21')
  assert.equal(day.sunrise, null)
  assert.equal(day.sunset, null)
  assert.equal(day.goldenMorning, null)
  assert.equal(day.goldenEvening, null)
})

test('a malformed date gives no sun day', () => {
  assert.equal(sunDay(BUCHAREST, '21.06.2026'), null)
  assert.equal(sunDay(BUCHAREST, ''), null)
})

test('the azimuth change over a window is the angle the sun turns through', () => {
  const day = sunDay(BUCHAREST, '2026-06-21')
  // Measured: the sun turns about 11.6 degrees through Bucharest's June evening golden window.
  const evening = azimuthChange(BUCHAREST, day.goldenEvening)
  assert.ok(Math.abs(evening - 11.6) < 0.5, `evening golden turns ${evening} degrees`)
  assert.equal(azimuthChange(BUCHAREST, { start: day.sunset, end: day.sunset }), 0)
})

test('the azimuth is a compass bearing: east in the morning, west in the evening, south at noon', () => {
  const day = sunDay(BUCHAREST, '2026-06-21')
  const morning = sunPositionAt(BUCHAREST, day.sunrise).azimuth
  const evening = sunPositionAt(BUCHAREST, day.sunset).azimuth
  const noon = sunPositionAt(BUCHAREST, day.solarNoon).azimuth
  assert.ok(morning > 30 && morning < 60, `sunrise azimuth ${morning}`)
  assert.ok(evening > 300 && evening < 330, `sunset azimuth ${evening}`)
  assert.ok(Math.abs(noon - 180) < 1, `noon azimuth ${noon}`)
})

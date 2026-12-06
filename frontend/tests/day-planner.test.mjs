import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'

async function loadTypeScriptModule(relativePath) {
  const { outputText } = ts.transpileModule(readFileSync(new URL(relativePath, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
  })
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
}

const { planFilmingDays } = await loadTypeScriptModule(
  '../src/lib/day-planner.ts'
)

const at = (hhmm) => new Date(`2026-06-01T${hhmm}:00Z`)
const window = (start, end) => ({ start: at(start), end: at(end) })

/** A sun of one day in UTC: morning and evening light windows, noon at 10:00. */
const SUN = {
  sunrise: at('05:30'),
  sunset: at('19:00'),
  solarNoon: at('10:00'),
  goldenMorning: window('05:30', '06:00'),
  goldenEvening: window('18:00', '18:40'),
  blueMorning: window('05:00', '05:30'),
  blueEvening: window('18:40', '19:00'),
  night: window('19:00', '23:00')
}

const DAY_ONE = { day: 1, startsAt: at('05:00'), sun: SUN }

const scene = (key, locationId, timeOfDay, extra = {}) => ({ key, locationId, timeOfDay, ...extra })

/** The slots as short strings, `kind start-end key`, to compare whole days at once. */
function summary(plan) {
  return plan.slots.map((slot) => {
    const span = `${slot.start.toISOString().slice(11, 16)}-${slot.end.toISOString().slice(11, 16)}`
    if (slot.kind === 'scene') return `scene ${slot.sceneKey} ${span}`
    return `${slot.kind} ${span}`
  })
}

test('indoor scenes group by location and travel only between locations', () => {
  const { days, unplaced } = planFilmingDays({
    scenes: [scene('a1', 'home', 'indoor'), scene('b1', 'office', 'indoor'), scene('a2', 'home', 'indoor')],
    days: [DAY_ONE]
  })
  assert.deepEqual(unplaced, [])
  assert.deepEqual(summary(days[0]), [
    'scene a1 05:00-05:20',
    'scene a2 05:20-05:40',
    'travel 05:40-06:10',
    'break 06:10-06:25',
    'scene b1 06:25-06:45'
  ])
})

test('a location is visited once: its indoor and evening scenes stay together', () => {
  const { days } = planFilmingDays({
    scenes: [
      scene('a1', 'home', 'indoor'),
      scene('b1', 'office', 'indoor'),
      scene('a2', 'home', 'golden_evening')
    ],
    days: [{ ...DAY_ONE, startsAt: at('06:00') }]
  })
  const visits = days[0].slots.filter((slot) => slot.kind === 'scene').map((slot) => slot.locationId)
  assert.deepEqual(visits, ['home', 'home', 'office'])
  assert.equal(days[0].slots.filter((slot) => slot.kind === 'travel').length, 1)
})

test('night scenes come last even when the script films them first', () => {
  const { days } = planFilmingDays({
    scenes: [scene('night', 'street', 'night'), scene('day', 'home', 'day')],
    days: [DAY_ONE]
  })
  const sceneKeys = days[0].slots.filter((slot) => slot.kind === 'scene').map((slot) => slot.sceneKey)
  assert.deepEqual(sceneKeys, ['day', 'night'])
  assert.equal(days[0].slots.at(-1).start.toISOString(), at('19:00').toISOString())
})

test('a golden group fits its window and the scene that does not fit overflows with the window', () => {
  const { days } = planFilmingDays({
    scenes: [
      scene('g1', 'roof', 'golden_evening', { minutes: 20 }),
      scene('g2', 'roof', 'golden_evening', { minutes: 20 }),
      scene('g3', 'roof', 'golden_evening', { minutes: 10 })
    ],
    days: [DAY_ONE]
  })
  assert.deepEqual(summary(days[0]), ['scene g1 18:00-18:20', 'scene g2 18:20-18:40'])
  assert.deepEqual(days[0].overflow, [
    { sceneKey: 'g3', reason: 'outside_window', window: window('18:00', '18:40') }
  ])
})

test('a golden morning group starts at the window, not before it', () => {
  const { days } = planFilmingDays({
    scenes: [scene('m1', 'park', 'golden_morning'), scene('m2', 'park', 'golden_morning')],
    days: [DAY_ONE]
  })
  assert.deepEqual(summary(days[0]), ['scene m1 05:30-05:50'])
  assert.equal(days[0].overflow[0].reason, 'outside_window')
})

test('blue hour uses the evening window when the date has one, otherwise the morning one', () => {
  const morningOnly = { ...SUN, blueEvening: null }
  const evening = planFilmingDays({ scenes: [scene('b', 'roof', 'blue_hour')], days: [DAY_ONE] })
  assert.deepEqual(summary(evening.days[0]), ['scene b 18:40-19:00'])
  const morning = planFilmingDays({
    scenes: [scene('b', 'roof', 'blue_hour')],
    days: [{ day: 1, startsAt: at('05:00'), sun: morningOnly }]
  })
  assert.deepEqual(summary(morning.days[0]), ['scene b 05:00-05:20'])
})

test('a light the date does not have overflows as no window, and no chosen date overflows as no date', () => {
  const polar = planFilmingDays({
    scenes: [scene('n', 'roof', 'night')],
    days: [{ day: 1, startsAt: at('05:00'), sun: { ...SUN, night: null } }]
  })
  assert.deepEqual(polar.days[0].overflow, [{ sceneKey: 'n', reason: 'no_window' }])
  const undated = planFilmingDays({
    scenes: [scene('g', 'roof', 'golden_morning'), scene('i', 'home', 'indoor')],
    days: [{ day: 1, startsAt: at('05:00'), sun: null }]
  })
  assert.deepEqual(undated.days[0].overflow, [{ sceneKey: 'g', reason: 'no_date' }])
  assert.deepEqual(summary(undated.days[0]), ['scene i 05:00-05:20'])
})

test('a scene moved to day 2 is planned on day 2, and a scene on a missing day is unplaced', () => {
  const dayTwo = { day: 2, startsAt: at('06:00'), sun: SUN }
  const { days, unplaced } = planFilmingDays({
    scenes: [scene('moved', 'home', 'indoor', { day: 2 }), scene('stay', 'home', 'indoor'), scene('lost', 'home', 'indoor', { day: 5 })],
    days: [DAY_ONE, dayTwo]
  })
  assert.deepEqual(summary(days[0]), ['scene stay 05:00-05:20'])
  assert.deepEqual(summary(days[1]), ['scene moved 06:00-06:20'])
  assert.deepEqual(unplaced, [{ sceneKey: 'lost', reason: 'no_day' }])
})

test('a custom travel time replaces the default between locations', () => {
  const { days } = planFilmingDays({
    scenes: [scene('a', 'home', 'indoor'), scene('b', 'office', 'indoor')],
    days: [DAY_ONE],
    travelMinutes: 10
  })
  assert.deepEqual(summary(days[0]), ['scene a 05:00-05:20', 'travel 05:20-05:30', 'break 05:30-05:45', 'scene b 05:45-06:05'])
})

test('the same input always gives the same plan', () => {
  const input = {
    scenes: [
      scene('a', 'roof', 'golden_evening'),
      scene('b', 'street', 'night'),
      scene('c', 'home', 'indoor'),
      scene('d', 'roof', 'day')
    ],
    days: [DAY_ONE]
  }
  assert.deepEqual(planFilmingDays(input), planFilmingDays(input))
})

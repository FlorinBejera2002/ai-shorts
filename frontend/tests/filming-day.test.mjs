import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'
import { libraryRecords } from './fixtures/scripts-workspace.mjs'

function moduleUrl(path, imports = {}) {
  let { outputText } = ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
  })
  for (const [name, url] of Object.entries(imports)) outputText = outputText.replaceAll(`'${name}'`, `'${url}'`)
  return `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
}
const sunPositionUrl = moduleUrl('../src/lib/sun-position.ts')
const shootUrl = moduleUrl('../src/lib/shoot.ts')
const filmingScheduleUrl = moduleUrl('../src/lib/filming-schedule.ts', {
  './shoot': shootUrl,
  './sun-position': sunPositionUrl
})
const {
  MAX_FILMING_SCRIPTS,
  filmingEditSettings,
  filmingHref,
  filmingPositions,
  filmingTakes,
  nextTake,
  parseFilmingScripts
} = await import(
  moduleUrl('../src/lib/filming-day.ts', {
    './filming-setup': moduleUrl('../src/lib/filming-setup.ts'),
    './filming-schedule': filmingScheduleUrl,
    './scripts-workspace': moduleUrl('../src/lib/scripts-workspace.ts'),
    './shoot': shootUrl
  })
)
const { filmingDaylight, lightCheck } = await import(filmingScheduleUrl)
const { sunDay } = await import(sunPositionUrl)

function script(index, shots, setup) {
  const record = structuredClone(libraryRecords()[index])
  record.snapshot = {
    ...record.snapshot,
    setup,
    scenes: shots.map((shot, position) => ({
      scene_number: position + 1,
      editor_id: `s${index}-${position + 1}`,
      duration_seconds: 5,
      dialogue: '',
      shot
    }))
  }
  return record
}
const names = (positions) => positions.map((position) => position.takes.map((take) => take.sceneId))

test('scenes filmed from the same place are next to each other, across scripts', () => {
  const first = script(0, ['direct', 'overhead', 'direct'])
  const second = script(1, ['overhead', 'direct'])
  assert.deepEqual(names(filmingPositions([first, second])), [
    ['s0-1', 's0-3', 's1-2'],
    ['s0-2', 's1-1']
  ])
})

test('another format or lens is another camera position', () => {
  const vertical = script(0, ['direct'], { device: 'phone', format: '9:16', phoneLens: 'auto' })
  const landscape = script(1, ['direct'], { device: 'phone', format: '16:9', phoneLens: 'auto' })
  const sameLens = script(2, ['direct'], { device: 'phone', format: '9:16', phoneLens: '2x' })
  assert.deepEqual(names(filmingPositions([vertical, landscape, sameLens])), [
    ['s0-1', 's2-1'],
    ['s1-1']
  ])
})

test('a scene keeps its place in the script and its own address', () => {
  const takes = filmingTakes(script(0, ['direct', 'close']))
  assert.deepEqual(takes.map((take) => take.order), [0, 1])
  assert.equal(new Set(takes.map((take) => take.key)).size, 2)
})

test('scenes saved without ids are named by the number they were written with', () => {
  const record = script(0, ['direct', 'close'])
  for (const scene of record.snapshot.scenes) delete scene.editor_id
  assert.deepEqual(filmingTakes(record).map((take) => take.sceneId), ['scene-1', 'scene-2'])
})

test('filming continues after the current scene and returns for skipped ones', () => {
  const takes = filmingTakes(script(0, ['direct', 'close', 'hands']))
  const filmed = new Set([takes[2].key])
  const isFilmed = (take) => filmed.has(take.key)
  assert.equal(nextTake(takes, isFilmed), takes[0])
  assert.equal(nextTake(takes, isFilmed, takes[1].key), takes[0])
  filmed.add(takes[0].key)
  assert.equal(nextTake(takes, isFilmed, takes[1].key), undefined)
})

test('the edit starts with the settings of the script, within the editor limits', () => {
  const record = script(0, ['direct'], { device: 'phone', format: '16:9' })
  Object.assign(record, { language: 'ro', targetDurationSeconds: 180 })
  assert.deepEqual(filmingEditSettings(record), {
    clip_count: 1,
    preserve_order: true,
    aspect_ratio: '16:9',
    language: 'ro',
    target_seconds: 90
  })
  assert.equal(filmingEditSettings({ ...record, language: 'fr' }).language, 'auto')
})

test('the address keeps the chosen scripts and ignores anything else', () => {
  const ids = libraryRecords().map((record) => record.id)
  const { searchParams } = new URL(filmingHref(ids.slice(0, 2), 'x.scene-1'), 'https://app.test')
  assert.deepEqual(parseFilmingScripts(searchParams.get('scripts')), ids.slice(0, 2))
  assert.equal(searchParams.get('scene'), 'x.scene-1')
  assert.deepEqual(parseFilmingScripts(`${ids[0]},${ids[0]},../admin`), [ids[0]])
  assert.deepEqual(parseFilmingScripts(null), [])
  const many = Array.from({ length: 20 }, (_, index) => `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`)
  assert.equal(parseFilmingScripts(many.join(',')).length, MAX_FILMING_SCRIPTS)
})

test('the filming day is translated in every language', () => {
  const keys = (value, prefix = '') =>
    Object.entries(value).flatMap(([key, item]) =>
      typeof item === 'object' ? keys(item, `${prefix}${key}.`) : [`${prefix}${key}`]
    )
  const [english, ...others] = ['en', 'ro', 'es'].map((locale) =>
    keys(JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), 'utf8')).scriptGenerator.filmingDay)
  )
  for (const other of others) assert.deepEqual(other, english)
})

test('scenes filmed in different light are different camera positions', () => {
  const day = script(0, ['direct', 'direct', 'direct'])
  day.snapshot.scenes[0].shoot = { time_of_day: 'day', light: { source: 'window' } }
  day.snapshot.scenes[1].shoot = { time_of_day: 'golden_evening', light: { source: 'golden' } }
  day.snapshot.scenes[2].lighting = 'window_right'
  assert.deepEqual(names(filmingPositions([day])), [['s0-1'], ['s0-2'], ['s0-3']])
})

/* Planned scenes: a shoot block with its location in the production plan. */

function plannedScene(locationId, timeOfDay, motion = {}) {
  return {
    location_id: locationId,
    time_of_day: timeOfDay,
    light: { source: 'kit', exposure: 'balanced' },
    motion: {
      preset: 'static_tripod',
      lens: '1x',
      rig: 'tripod',
      operator: { kind: 'none', count: 0 },
      params: { distance_m: 0, angle_deg: 0, side: 'right' },
      ...motion
    }
  }
}

function productionOf(locations) {
  return {
    equipment: { device: 'phone' },
    locations: locations.map(([id, label, place, isPublic = false]) => ({
      id,
      label,
      place,
      public: isPublic
    }))
  }
}

function planScript(index, production, shoots) {
  const record = structuredClone(libraryRecords()[index])
  record.snapshot = {
    ...record.snapshot,
    production,
    scenes: shoots.map((shoot, position) => ({
      scene_number: position + 1,
      editor_id: `p${index}-${position + 1}`,
      duration_seconds: 5,
      dialogue: '',
      shot: 'direct',
      shoot
    }))
  }
  return record
}

const BUCHAREST_JUNE = { date: '2026-06-21', cityId: 'bucharest' }

test('planned scenes with the same setup and location are one setup, across scripts', () => {
  const park = productionOf([['park', 'Parc', 'park']])
  const first = planScript(0, park, [plannedScene('park', 'day'), plannedScene('park', 'day')])
  const second = planScript(1, park, [plannedScene('park', 'day')])
  assert.deepEqual(names(filmingPositions([first, second])), [['p0-1', 'p0-2', 'p1-1']])
})

test('the same setup at two places is two setups', () => {
  const plan = productionOf([
    ['a', 'Parc', 'park'],
    ['b', 'Strada', 'park']
  ])
  const script = planScript(0, plan, [plannedScene('a', 'day'), plannedScene('b', 'day')])
  assert.deepEqual(names(filmingPositions([script])), [['p0-1'], ['p0-2']])
})

test('a different motion or rig is another setup in the same place', () => {
  const plan = productionOf([['park', 'Parc', 'park']])
  const script = planScript(0, plan, [
    plannedScene('park', 'day'),
    plannedScene('park', 'day', { rig: 'handheld' }),
    plannedScene('park', 'day', { params: { distance_m: 2, angle_deg: 0, side: 'right' } })
  ])
  assert.equal(filmingPositions([script]).length, 3)
})

test('planned setups follow the location order of the plan, then the light, night last', () => {
  const plan = productionOf([
    ['street', 'Strada', 'street'],
    ['park', 'Parc', 'park']
  ])
  const script = planScript(0, plan, [
    plannedScene('park', 'night'),
    plannedScene('street', 'golden_evening'),
    plannedScene('park', 'golden_evening'),
    plannedScene('street', 'day'),
    plannedScene('park', 'golden_morning')
  ])
  assert.deepEqual(names(filmingPositions([script])), [['p0-4'], ['p0-2'], ['p0-5'], ['p0-3'], ['p0-1']])
})

test('indoor scenes keep the camera grouping of scenes without a plan', () => {
  const plan = productionOf([['studio', 'Studio', 'studio']])
  const script = planScript(0, plan, [plannedScene('studio', 'indoor'), plannedScene('studio', 'indoor')])
  const [position] = filmingPositions([script])
  assert.deepEqual(names([position]), [['p0-1', 'p0-2']])
  assert.equal(position.shoot, undefined)
  assert.equal(position.key.startsWith('shoot:'), false)
  assert.equal(filmingTakes(script)[0].shoot, undefined)
})

test('a planned scene whose location is missing keeps the camera grouping', () => {
  const script = planScript(0, productionOf([]), [plannedScene('gone', 'day')])
  assert.equal(filmingTakes(script)[0].shoot, undefined)
})

test('a golden evening setup reports the sun window of the chosen day', () => {
  const park = productionOf([['park', 'Parc', 'park']])
  const script = planScript(0, park, [plannedScene('park', 'golden_evening')])
  const [position] = filmingPositions([script], filmingDaylight(BUCHAREST_JUNE))
  assert.equal(position.shoot.light.status, 'fits')
  const { window, steady, azimuthChangeDegrees } = position.shoot.light
  // Measured with the sun calculator: the window starts near 20:19 and ends near 21:26 local time.
  assert.ok(Math.abs(window.start.getTime() - Date.parse('2026-06-21T17:19:00Z')) < 2 * 60000)
  assert.ok(Math.abs(window.end.getTime() - Date.parse('2026-06-21T18:26:00Z')) < 2 * 60000)
  assert.ok(Math.abs(azimuthChangeDegrees - 11.6) < 0.5)
  assert.equal(steady, true)
})

test('a location written in two scripts with opposite plans stays in one block', () => {
  const plan = productionOf([['park', 'Parc', 'park'], ['street', 'Strada', 'street']])
  const reversed = productionOf([['street', 'Strada', 'street'], ['park', 'Parc', 'park']])
  const first = planScript(0, plan, [plannedScene('park', 'day'), plannedScene('street', 'day')])
  const second = planScript(1, reversed, [plannedScene('street', 'golden_evening'), plannedScene('park', 'golden_evening')])
  assert.deepEqual(names(filmingPositions([first, second])), [['p0-1'], ['p1-2'], ['p0-2'], ['p1-1']])
})

test('the lens written in the plan does not split a setup filmed with the same camera', () => {
  const plan = productionOf([['park', 'Parc', 'park']])
  const script = planScript(0, plan, [plannedScene('park', 'day', { lens: '1x' }), plannedScene('park', 'day', { lens: '2x' })])
  assert.deepEqual(names(filmingPositions([script])), [['p0-1', 'p0-2']])
})

test('a planned indoor take keeps its place and light', () => {
  const plan = productionOf([['studio', 'Studio', 'studio']])
  const [take] = filmingTakes(planScript(0, plan, [plannedScene('studio', 'indoor')]))
  assert.equal(take.planned.location.place, 'studio')
  assert.equal(take.planned.timeOfDay, 'indoor')
  assert.equal(take.shoot, undefined)
})

test('a planned setup asks for a date when none is chosen', () => {
  const park = productionOf([['park', 'Parc', 'park']])
  const script = planScript(0, park, [plannedScene('park', 'golden_evening'), plannedScene('park', 'day')])
  const positions = filmingPositions([script])
  assert.equal(positions.find((position) => position.shoot?.timeOfDay === 'golden_evening').shoot.light.status, 'no_date')
  assert.equal(positions.find((position) => position.shoot?.timeOfDay === 'day').shoot.light.status, 'not_needed')
})

test('an unknown city has no sun, so the light asks for a date', () => {
  const park = productionOf([['park', 'Parc', 'park']])
  const script = planScript(0, park, [plannedScene('park', 'night')])
  const [position] = filmingPositions([script], filmingDaylight({ date: '2026-06-21', cityId: 'atlantis' }))
  assert.equal(position.shoot.light.status, 'no_date')
})

test('a window the date does not have is missing, as in the polar north', () => {
  const tromso = { latitude: 69.6492, longitude: 18.9553, timeZone: 'Europe/Oslo' }
  const daylight = { location: tromso, sun: sunDay(tromso, '2026-06-21') }
  assert.equal(lightCheck('golden_evening', daylight).status, 'missing')
  assert.equal(lightCheck('night', daylight).status, 'missing')
  assert.equal(lightCheck('blue_hour', daylight).status, 'missing')
  assert.deepEqual(lightCheck('day', daylight), { status: 'not_needed' })
})

test('a sun that turns more than the tolerance through its window is not steady', () => {
  // The evening golden window in Tromsø in late August turns the sun through about 34 degrees.
  const tromso = { latitude: 69.6492, longitude: 18.9553, timeZone: 'Europe/Oslo' }
  const daylight = { location: tromso, sun: sunDay(tromso, '2026-08-20') }
  const light = lightCheck('golden_evening', daylight)
  assert.equal(light.status, 'fits')
  assert.ok(Math.abs(light.azimuthChangeDegrees - 33.7) < 0.5, `turns ${light.azimuthChangeDegrees} degrees`)
  assert.equal(light.steady, false)
})

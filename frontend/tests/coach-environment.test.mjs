import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'

async function loadTypeScriptModule(relativePath) {
  const source = readFileSync(new URL(relativePath, import.meta.url), 'utf8')
  const transpiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    fileName: relativePath,
    reportDiagnostics: true
  })
  const errors = (transpiled.diagnostics ?? []).filter(
    (diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error
  )
  assert.deepEqual(errors, [], relativePath + ' should transpile cleanly')
  return import('data:text/javascript;base64,' + Buffer.from(transpiled.outputText).toString('base64'))
}

const { coachEnvironment, isIndoorEnvironment } = await loadTypeScriptModule('../src/lib/coach-environment.ts')
const { LIGHT_PRESETS } = await loadTypeScriptModule('../src/lib/light-presets.ts')

const timeWindow = (startIso, endIso) => ({ start: new Date(startIso), end: new Date(endIso) })
const midpoint = (span) => new Date((span.start.getTime() + span.end.getTime()) / 2).getTime()

const SUN_DAY = {
  sunrise: new Date('2026-06-21T02:50:00Z'),
  sunset: new Date('2026-06-21T18:50:00Z'),
  solarNoon: new Date('2026-06-21T10:50:00Z'),
  goldenMorning: timeWindow('2026-06-21T02:50:00Z', '2026-06-21T03:20:00Z'),
  goldenEvening: timeWindow('2026-06-21T18:20:00Z', '2026-06-21T18:50:00Z'),
  blueMorning: null,
  blueEvening: timeWindow('2026-06-21T18:50:00Z', '2026-06-21T19:10:00Z'),
  night: timeWindow('2026-06-21T19:10:00Z', '2026-06-22T02:30:00Z')
}

/** A sun at a fixed position for every instant, unless the test replaces it. */
function sunAt(altitude, azimuth) {
  const calls = []
  const positionAt = (instant) => {
    calls.push(instant.getTime())
    return { altitude, azimuth }
  }
  return { day: SUN_DAY, positionAt, calls }
}

const production = (place, extra = {}) => ({
  locations: [{ id: 'spot', place, public: place !== 'studio' && place !== 'home', ...extra.location }],
  sky: extra.sky ?? 'clear'
})

const shoot = (source, timeOfDay = 'day', locationId = 'spot') => ({
  location_id: locationId,
  time_of_day: timeOfDay,
  light: { source, exposure: 'balanced' }
})

const environment = (input) => coachEnvironment({ presets: LIGHT_PRESETS, ...input })

test('a script without a shoot block is filmed in the studio, as before', () => {
  const result = environment({})
  assert.equal(result.kind, 'studio')
  assert.equal(result.indoor, true)
  assert.equal(result.sky, null)
  assert.equal(result.timeOfDay, 'indoor')
  assert.equal(result.lightSource, 'kit')
  assert.deepEqual(result.kit, [])
  assert.deepEqual(result.indicators, [])
  assert.deepEqual(result.sun, {
    altitude: null,
    azimuth: null,
    relativeAzimuth: null,
    relation: null,
    inFrame: false
  })
})

test('a studio location in the plan is the studio too, and ignores any sun', () => {
  const sun = sunAt(40, 180)
  const result = environment({
    shoot: shoot('kit', 'indoor'),
    production: production('studio'),
    camera: { yaw: 0, pitch: 0 },
    sun,
    sunOverride: 'back'
  })
  assert.equal(result.kind, 'studio')
  assert.equal(result.sun.relation, null)
  assert.equal(sun.calls.length, 0)
})

test('the place of the scene maps to its environment kind', () => {
  const kindOf = (place, timeOfDay = 'day') =>
    environment({ shoot: shoot('window', timeOfDay), production: production(place) }).kind
  assert.equal(kindOf('home', 'indoor'), 'room')
  assert.equal(kindOf('office', 'indoor'), 'room')
  assert.equal(kindOf('shop_interior', 'indoor'), 'public_interior')
  assert.equal(kindOf('public_transport', 'day'), 'public_interior')
  assert.equal(kindOf('car_parked', 'day'), 'car_parked')
  assert.equal(kindOf('park', 'day'), 'outdoor')
  assert.equal(kindOf('street', 'golden_evening'), 'outdoor')
  assert.equal(kindOf('street', 'night'), 'night_street')
  assert.equal(kindOf('park', 'night'), 'night_street')
})

test('a scene whose location is missing from the plan falls back to the studio', () => {
  const result = environment({ shoot: shoot('kit', 'indoor', 'gone'), production: production('street') })
  assert.equal(result.kind, 'studio')
})

test('only enclosed rooms have a ceiling; a parked car and outdoors do not', () => {
  const indoor = (place) =>
    environment({ shoot: shoot('window', 'indoor'), production: production(place) }).indoor
  assert.equal(indoor('home'), true)
  assert.equal(indoor('shop_interior'), true)
  assert.equal(indoor('car_parked'), false)
  assert.equal(environment({ shoot: shoot('sun_direct'), production: production('beach') }).indoor, false)
})

test('the sky is shown outdoors and through a parked car, but not inside rooms', () => {
  const skyOf = (place, timeOfDay) =>
    environment({ shoot: shoot('window', timeOfDay), production: production(place, { sky: 'overcast' }) }).sky
  assert.equal(skyOf('beach', 'day'), 'overcast')
  assert.equal(skyOf('car_parked', 'day'), 'overcast')
  assert.equal(skyOf('home', 'indoor'), null)
  assert.equal(skyOf('shop_interior', 'indoor'), null)
})

test('the scene carries the preset and kit of its light source', () => {
  const result = environment({ shoot: shoot('night_street', 'night'), production: production('street') })
  assert.equal(result.lightSource, 'night_street')
  assert.equal(result.lightPreset, LIGHT_PRESETS.night_street)
  assert.deepEqual(result.kit, LIGHT_PRESETS.night_street.kit)
})

test('a studio shoot with a kit light lists its kit; a legacy scene lists none', () => {
  const planned = environment({ shoot: shoot('kit', 'indoor'), production: production('studio') })
  assert.deepEqual(planned.kit, LIGHT_PRESETS.kit.kit)
  assert.deepEqual(environment({}).kit, [])
})

test('the sun is placed against the lens: behind, in front, and either side', () => {
  const relationAt = (azimuth) => {
    const result = environment({
      shoot: shoot('sun_direct'),
      production: production('beach'),
      camera: { yaw: 0, pitch: 0 },
      sun: sunAt(40, azimuth)
    })
    return result.sun.relation
  }
  // Yaw 0 films towards the south, so the lens bearing is 180 degrees.
  assert.equal(relationAt(180), 'back', 'the sun is on the lens side of the person')
  assert.equal(relationAt(0), 'front', 'the sun is behind the camera')
  assert.equal(relationAt(90), 'side_left', 'the sun is to the east, on the left of the lens')
  assert.equal(relationAt(270), 'side_right', 'the sun is to the west, on the right of the lens')
})

test('the side boundaries sit at 45 and 135 degrees from the lens axis', () => {
  const relativeAt = (offset) =>
    environment({
      shoot: shoot('sun_direct'),
      production: production('beach'),
      camera: { yaw: 0, pitch: 0 },
      sun: sunAt(20, (180 + offset + 360) % 360)
    }).sun.relation
  assert.equal(relativeAt(45), 'back')
  assert.equal(relativeAt(46), 'side_right')
  assert.equal(relativeAt(134), 'side_right')
  assert.equal(relativeAt(136), 'front')
  assert.equal(relativeAt(-46), 'side_left')
})

test('a sun below the horizon has no relation and is not visible', () => {
  const result = environment({
    shoot: shoot('blue', 'blue_hour'),
    production: production('beach'),
    camera: { yaw: 0, pitch: 0 },
    sun: sunAt(-5, 180)
  })
  assert.equal(result.sun.relation, 'not_visible')
  assert.equal(result.sun.altitude, -5)
  assert.deepEqual(result.indicators.filter((indicator) => indicator === 'back_light'), [])
})

test('the sun is taken at the middle of the light window of the scene', () => {
  const instantFor = (timeOfDay) => {
    const sun = sunAt(10, 0)
    environment({ shoot: shoot('golden', timeOfDay), production: production('beach'), camera: { yaw: 0, pitch: 0 }, sun })
    return sun.calls[0]
  }
  assert.equal(instantFor('golden_morning'), midpoint(SUN_DAY.goldenMorning))
  assert.equal(instantFor('golden_evening'), midpoint(SUN_DAY.goldenEvening))
  assert.equal(instantFor('day'), SUN_DAY.solarNoon.getTime())
  assert.equal(instantFor('night'), midpoint(SUN_DAY.night))
  assert.equal(instantFor('blue_hour'), midpoint(SUN_DAY.blueEvening))
})

test('blue hour uses the morning window when the day has no evening one', () => {
  const sun = sunAt(-5, 0)
  const morning = timeWindow('2026-06-21T02:20:00Z', '2026-06-21T02:50:00Z')
  environment({
    shoot: shoot('blue', 'blue_hour'),
    production: production('beach'),
    camera: { yaw: 0, pitch: 0 },
    sun: { ...sun, day: { ...SUN_DAY, blueEvening: null, blueMorning: morning } }
  })
  assert.equal(sun.calls[0], midpoint(morning))
})

test('a time of day the date does not have leaves the sun unknown', () => {
  const sun = sunAt(10, 0)
  const result = environment({
    shoot: shoot('night_street', 'night'),
    production: production('street'),
    camera: { yaw: 0, pitch: 0 },
    sun: { ...sun, day: { ...SUN_DAY, night: null } }
  })
  assert.equal(sun.calls.length, 0)
  assert.equal(result.sun.altitude, null)
  assert.equal(result.sun.relation, null)
})

test('a sun override sets the relation even when the sun is not known', () => {
  const overridden = (sunOverride) =>
    environment({ shoot: shoot('window'), production: production('home'), sunOverride }).sun.relation
  assert.equal(overridden('front'), 'front')
  assert.equal(overridden('back'), 'back')
  assert.equal(overridden('side'), 'side_right')
})

test('a side override keeps the side the sun is on and only chooses one when there is none', () => {
  const withSide = (azimuth, sunOverride) =>
    environment({
      shoot: shoot('sun_direct'),
      production: production('beach'),
      camera: { yaw: 0, pitch: 0 },
      sun: sunAt(30, azimuth),
      sunOverride
    }).sun.relation
  assert.equal(withSide(90, 'side'), 'side_left')
  assert.equal(withSide(0, 'side'), 'side_right', 'the sun is behind the camera, so the side is chosen')
  assert.equal(withSide(0, 'back'), 'back')
  assert.equal(withSide(180, 'front'), 'front')
})

test('the override replaces the relation of a visible sun, but not the sun geometry', () => {
  const result = environment({
    shoot: shoot('sun_direct'),
    production: production('beach'),
    camera: { yaw: 0, pitch: 0 },
    sun: sunAt(40, 0),
    sunOverride: 'back'
  })
  assert.equal(result.sun.relation, 'back')
  assert.equal(result.sun.relativeAzimuth, 180)
  assert.equal(result.sun.inFrame, false)
})

test('sun in frame needs the sun within 20 degrees of the lens axis, lens pitch included', () => {
  const inFrame = (altitude, relativeOffset, pitch) =>
    environment({
      shoot: shoot('sun_direct'),
      production: production('beach'),
      camera: { yaw: 0, pitch },
      sun: sunAt(altitude, (180 + relativeOffset + 360) % 360)
    }).sun.inFrame
  assert.equal(inFrame(5, 10, 0), true)
  assert.equal(inFrame(5, 25, 0), false)
  assert.equal(inFrame(30, 0, 30), true, 'a lens tilted up towards the sun sees it')
  assert.equal(inFrame(30, 0, -30), false, 'a lens tilted down does not')
})

test('exposure indicators follow the light and the sun, as plan 4.3 names them', () => {
  const indicatorsOf = (source, timeOfDay, place, sun, extra = {}) =>
    environment({
      shoot: shoot(source, timeOfDay),
      production: production(place),
      camera: { yaw: 0, pitch: 0 },
      sun,
      ...extra
    }).indicators
  assert.deepEqual(indicatorsOf('sun_direct', 'day', 'beach', sunAt(60, 0)), ['expose_face', 'harsh_noon'])
  assert.deepEqual(indicatorsOf('sun_direct', 'day', 'beach', sunAt(30, 0)), ['expose_face'])
  assert.deepEqual(indicatorsOf('night_street', 'night', 'street', sunAt(-20, 0)), ['low_light'])
  // Straight behind the person at 60 degrees of altitude, the sun is 60 degrees off the lens axis.
  assert.deepEqual(indicatorsOf('sun_direct', 'day', 'beach', sunAt(60, 180)), [
    'expose_face',
    'harsh_noon',
    'back_light'
  ])
  assert.deepEqual(indicatorsOf('sun_direct', 'day', 'beach', sunAt(5, 180)), [
    'expose_face',
    'sun_in_frame',
    'back_light'
  ])
})

test('back light lights the expose-for-face warning even without a preset advice', () => {
  const result = environment({
    shoot: shoot('sky_overcast', 'day'),
    production: production('beach'),
    camera: { yaw: 0, pitch: 0 },
    sun: sunAt(20, 180)
  })
  assert.ok(result.indicators.includes('expose_face'))
  assert.ok(result.indicators.includes('back_light'))
})

test('no harsh noon when the altitude is unknown', () => {
  const result = environment({ shoot: shoot('sun_direct'), production: production('beach') })
  assert.deepEqual(result.indicators, ['expose_face'])
})

test('a night street with the sun set below the horizon raises no sun warnings, even with a back override', () => {
  const result = environment({
    shoot: shoot('night_street', 'night'),
    production: production('street'),
    camera: { yaw: 0, pitch: 0 },
    sun: sunAt(-12, 180),
    sunOverride: 'back'
  })
  assert.equal(result.sun.relation, 'not_visible')
  const sunWarnings = ['expose_face', 'back_light', 'sun_in_frame']
  assert.deepEqual(result.indicators.filter((indicator) => sunWarnings.includes(indicator)), [])
})

test('a partly cloudy sky with the sun up warns that cloud may pass, and a clear sky does not', () => {
  const warned = (sky) =>
    environment({
      shoot: shoot('sun_direct'),
      production: production('beach', { sky }),
      camera: { yaw: 0, pitch: 0 },
      sun: sunAt(30, 90)
    }).indicators.includes('passing_cloud')
  assert.equal(warned('partly_cloudy'), true)
  assert.equal(warned('clear'), false)
})

test('the plan alone decides whether a scene is indoors, so the camera ceiling can be applied first', () => {
  assert.equal(isIndoorEnvironment(undefined, undefined), true)
  assert.equal(isIndoorEnvironment(shoot('window', 'day'), production('home')), true)
  assert.equal(isIndoorEnvironment(shoot('sun_direct'), production('beach')), false)
  assert.equal(isIndoorEnvironment(shoot('night_street', 'night'), production('street')), false)
})

test('the people of a scene come from its location, the plan and the shoot block', () => {
  const plan = {
    locations: [{ id: 'spot', place: 'street', public: true, crowd: 'busy' }],
    sky: 'clear',
    talent_count: 2
  }
  const walking = { ...shoot('sun_direct', 'day'), subjects: { count: 2, bystanders: 'featured', minor_present: false }, motion: { preset: 'subject_walk_fixed_camera' } }
  const result = environment({ shoot: walking, production: plan, sun: sunAt(40, 180) })
  assert.deepEqual(result.people, { crowd: 'busy', presenterCount: 2, featuredCount: 2, walkingSubject: true })
})

test('a scene without a shoot plan has one presenter, no crowd and no walk', () => {
  assert.deepEqual(environment({}).people, { crowd: 'none', presenterCount: 1, featuredCount: 0, walkingSubject: false })
  const planned = environment({ shoot: shoot('kit', 'indoor'), production: production('studio') })
  assert.deepEqual(planned.people, { crowd: 'none', presenterCount: 1, featuredCount: 0, walkingSubject: false })
})

test('every preset where the presenter walks bobs the presenter, and no other preset does', () => {
  const walksOf = (preset) => environment({ shoot: { ...shoot('sun_direct', 'day'), motion: { preset } } }).people.walkingSubject
  for (const preset of ['subject_walk_fixed_camera', 'walk_selfie', 'chest_pov_walk']) {
    assert.equal(walksOf(preset), true, preset)
  }
  for (const preset of ['helper_follow_behind', 'helper_lead', 'static_tripod']) {
    assert.equal(walksOf(preset), false, preset)
  }
})

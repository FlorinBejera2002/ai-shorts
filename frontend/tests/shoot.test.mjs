import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'

async function loadTypeScriptModule(path) {
  const { outputText } = ts.transpileModule(
    readFileSync(new URL(path, import.meta.url), 'utf8'),
    { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }
  )
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
}

const {
  SHOOT_CATALOG,
  availableOperator,
  createLocation,
  defaultProduction,
  EQUIPMENT_FLAGS,
  fitMotionDuration,
  isOutdoorLocation,
  normalizeProduction,
  normalizeShoot,
  teamOperators,
  withEquipment,
  withMicrophone
} = await loadTypeScriptModule('../src/lib/shoot.ts')
const { CAMERA_FOCAL_LENGTHS } = await loadTypeScriptModule('../src/lib/filming-setup.ts')

const catalogJson = JSON.parse(
  readFileSync(new URL('../../backend/internal/scripts/prompts/shoot.json', import.meta.url), 'utf8')
)

test('the TypeScript catalog mirrors the backend shoot.json', () => {
  const { about: _about, ...expected } = catalogJson
  assert.deepEqual(SHOOT_CATALOG, expected)
})

test('the camera lens list matches the catalog focal lengths', () => {
  assert.deepEqual([...CAMERA_FOCAL_LENGTHS], catalogJson.focalLengths)
})

test('an empty plan is a single studio location filmed by one person', () => {
  const plan = normalizeProduction(undefined)
  assert.equal(plan.schema_version, 2)
  assert.equal(plan.sky, 'unknown')
  assert.deepEqual(plan.locations, [])
  assert.deepEqual(plan.equipment.mic, ['phone_internal'])
  assert.deepEqual(plan.operators_available, { solo: true, helper_count: 0 })
  assert.deepEqual(defaultProduction().locations.map((location) => [location.id, location.place]), [
    ['loc-1', 'studio']
  ])
})

test('unknown tokens fall back to their defaults', () => {
  const plan = normalizeProduction({
    sky: 'hail',
    city_id: 'Atlantis',
    time_of_day: 'noon',
    equipment: { device: 'drone', mic: ['lav_wired', 'laser', 'lav_wired'] },
    locations: [{ place: 'moon', permit_status: 'maybe', noise: 'loud', crowd: 'few' }]
  })
  assert.equal(plan.sky, 'unknown')
  assert.equal(plan.city_id, 'bucharest')
  assert.equal(plan.time_of_day, 'indoor')
  assert.equal(plan.equipment.device, 'phone')
  assert.deepEqual(plan.equipment.mic, ['lav_wired'])
  assert.equal(plan.locations[0].place, 'studio')
  assert.equal(plan.locations[0].permit_status, 'none_needed')
  assert.equal(plan.locations[0].noise, 'loud')
})

test('location ids stay unique and valid, and at most four locations are kept', () => {
  const plan = normalizeProduction({
    locations: [
      { id: 'kitchen' },
      { id: 'Kitchen' },
      { id: 'Bad Id!' },
      { id: 'park-1' },
      { id: 'extra' },
      'not a location'
    ]
  })
  assert.deepEqual(
    plan.locations.map((location) => location.id),
    ['kitchen', 'loc-2', 'loc-3', 'park-1']
  )
})

test('a public outdoor location defaults to an unknown permit and keeps a short label', () => {
  const label = 'x'.repeat(120)
  const [location] = normalizeProduction({
    locations: [{ id: 'strada', place: 'street', public: true, label }]
  }).locations
  assert.equal(location.permit_status, 'unknown')
  assert.equal(location.public, true)
  assert.equal(location.label.length, 80)
})

test('helpers are clamped to two and an invalid date is dropped', () => {
  assert.deepEqual(normalizeProduction({ operators_available: { helper_count: 5 } }).operators_available, {
    solo: true,
    helper_count: 2
  })
  assert.equal(normalizeProduction({ operators_available: { helper_count: -1 } }).operators_available.helper_count, 0)
  assert.equal(normalizeProduction({ operators_available: { helper_count: '1' } }).operators_available.helper_count, 1)
  assert.equal(normalizeProduction({ date: '2026-02-30' }).date, '')
  assert.equal(normalizeProduction({ date: '2026-12-05' }).date, '2026-12-05')
})

test('a plan has one presenter unless the brief asks for two, and the scenes follow it', () => {
  assert.equal(normalizeProduction(undefined).talent_count, 1)
  assert.equal(normalizeProduction({ talent_count: 2 }).talent_count, 2)
  assert.equal(normalizeProduction({ talent_count: '2' }).talent_count, 2)
  assert.equal(normalizeProduction({ talent_count: 3 }).talent_count, 1)
  assert.equal(normalizeProduction({ talent_count: 'two' }).talent_count, 1)
  const plan = normalizeProduction({ talent_count: 2, locations: [{ id: 'sala', place: 'home' }] })
  assert.equal(normalizeShoot({}, plan).subjects.count, 2)
  assert.equal(normalizeShoot({}, undefined).subjects.count, 1)
})

test('the team the brief shows decides who can operate the camera', () => {
  assert.equal(availableOperator(undefined), 'self')
  assert.equal(availableOperator({ ...defaultProduction(), operators_available: teamOperators(0) }), 'self')
  assert.equal(availableOperator({ ...defaultProduction(), operators_available: teamOperators(1) }), 'helper')
  assert.equal(availableOperator({ ...defaultProduction(), operators_available: teamOperators(2) }), 'two_helpers')
})

test('equipment flags toggle on their own and the microphone is one choice', () => {
  let equipment = defaultProduction().equipment
  equipment = withEquipment(equipment, 'tripod', true)
  assert.equal(equipment.tripod, true)
  assert.equal(equipment.gimbal, false)
  equipment = withMicrophone(equipment, 'boom')
  assert.deepEqual(equipment.mic, ['boom'])
  equipment = withMicrophone(equipment, 'phone_internal')
  assert.deepEqual(equipment.mic, ['phone_internal'])
  for (const flag of EQUIPMENT_FLAGS) {
    assert.equal(typeof equipment[flag], 'boolean')
  }
})

test('a scene without a time takes the day time of the brief when its place allows it', () => {
  const plan = normalizeProduction({
    time_of_day: 'golden_evening',
    locations: [{ id: 'strada', place: 'street' }, { id: 'sala', place: 'home' }]
  })
  assert.equal(normalizeShoot({ location_id: 'strada' }, plan).time_of_day, 'golden_evening')
  assert.equal(normalizeShoot({ location_id: 'strada' }, plan).light.source, 'golden')
  assert.equal(normalizeShoot({ location_id: 'sala' }, plan).time_of_day, 'indoor')
  assert.equal(normalizeShoot({ location_id: 'strada', time_of_day: 'blue_hour' }, plan).time_of_day, 'blue_hour')
  const dayPlan = normalizeProduction({ time_of_day: 'indoor', locations: [{ id: 'strada', place: 'street' }] })
  assert.equal(normalizeShoot({ location_id: 'strada' }, dayPlan).time_of_day, 'day')
})

test('incidental passers-by are offered only where a location has a crowd', () => {
  const quiet = normalizeProduction({ locations: [{ id: 'parc', place: 'park' }] })
  assert.equal(normalizeShoot({ subjects: { bystanders: 'incidental' } }, quiet).subjects.bystanders, 'none')
  const busy = normalizeProduction({ locations: [{ id: 'parc', place: 'park', crowd: 'busy' }] })
  assert.equal(normalizeShoot({ subjects: { bystanders: 'incidental' } }, busy).subjects.bystanders, 'incidental')
  assert.equal(normalizeShoot({ subjects: { bystanders: 'featured' } }, busy).subjects.bystanders, 'none')
})

test('outdoor locations are the ones that need a sky and a permit check', () => {
  assert.equal(isOutdoorLocation({ place: 'home', public: false }), false)
  assert.equal(isOutdoorLocation({ place: 'home', public: true }), true)
  assert.equal(isOutdoorLocation({ place: 'street', public: false }), true)
})

test('blank numbers are missing values, so a keyframe with a blank time is dropped', () => {
  const shoot = normalizeShoot(
    { motion: { preset: 'custom', keyframes: [{ t: '' }, { t: ' 2 ', camera_x: '' }] } },
    undefined
  )
  assert.equal(shoot.motion.keyframes.length, 1)
  assert.equal(shoot.motion.keyframes[0].t, 2)
  assert.equal('camera_x' in shoot.motion.keyframes[0], false)
})

test('a scene without a shoot block still gets a studio shot with a static tripod', () => {
  const shoot = normalizeShoot({}, undefined, undefined)
  assert.equal(shoot.location_id, '')
  assert.equal(shoot.time_of_day, 'indoor')
  assert.deepEqual(shoot.light, { source: 'kit', exposure: 'balanced' })
  assert.equal(shoot.motion.preset, 'static_tripod')
  assert.equal(shoot.motion.rig, 'tripod')
  assert.deepEqual(shoot.audio, { capture: 'live_sync', mic: 'phone_internal', wind: 'none', noise: 'quiet' })
  assert.equal(shoot.requires_permit, false)
  assert.equal(shoot.wardrobe_id, undefined)
})

test('sun is not offered indoors and falls back to the place light', () => {
  const plan = normalizeProduction({ locations: [{ id: 'sala', place: 'home' }] })
  const shoot = normalizeShoot({ location_id: 'sala', light: { source: 'sun_direct' } }, plan)
  assert.equal(shoot.light.source, 'kit')
})

test('a legacy lighting token maps to its source when the place allows it', () => {
  const plan = normalizeProduction({ locations: [{ id: 'sala', place: 'home' }] })
  const shoot = normalizeShoot({ location_id: 'sala' }, plan, 'window_right')
  assert.deepEqual(shoot.light, { source: 'window', exposure: 'expose_face' })
})

test('a car shot cannot walk and falls back to the car preset', () => {
  const plan = normalizeProduction({
    locations: [{ id: 'masina', place: 'car_parked' }],
    operators_available: { solo: true, helper_count: 0 }
  })
  const shoot = normalizeShoot({ location_id: 'masina', motion: { preset: 'walk_selfie' } }, plan)
  assert.equal(shoot.motion.preset, 'car_parked_passenger')
  assert.equal(shoot.motion.rig, 'car_mount')
})

test('a helper preset needs a helper in the team', () => {
  const plan = normalizeProduction({ locations: [{ id: 'sala', place: 'home' }] })
  assert.equal(normalizeShoot({ motion: { preset: 'helper_push_in' } }, plan).motion.preset, 'static_tripod')
  const withHelper = normalizeProduction({
    locations: [{ id: 'sala', place: 'home' }],
    operators_available: { solo: true, helper_count: 1 }
  })
  const shoot = normalizeShoot({ motion: { preset: 'helper_push_in', operator: { kind: 'self' } } }, withHelper)
  assert.equal(shoot.motion.preset, 'helper_push_in')
  assert.deepEqual(shoot.motion.operator, { kind: 'helper', count: 1 })
})

test('no selfie when a bystander is featured or the place is busy', () => {
  const plan = normalizeProduction({
    locations: [{ id: 'strada', place: 'street', crowd: 'busy' }]
  })
  const shoot = normalizeShoot({ location_id: 'strada', motion: { preset: 'walk_selfie' } }, plan)
  assert.notEqual(shoot.motion.preset, 'walk_selfie')
})

test('a custom move without keyframes is refused', () => {
  const shoot = normalizeShoot({ motion: { preset: 'custom' } }, undefined)
  assert.equal(shoot.motion.preset, 'static_tripod')
  assert.equal('keyframes' in shoot.motion, false)
})

test('keyframes of a custom move are clamped and kept with a valid time', () => {
  const shoot = normalizeShoot(
    {
      motion: {
        preset: 'custom',
        keyframes: [{ t: 1, camera_x: 99 }, { camera_x: 1 }, { t: 2 }]
      }
    },
    normalizeProduction({ locations: [{ id: 'sala', place: 'home' }] })
  )
  assert.equal(shoot.motion.preset, 'custom')
  assert.deepEqual(shoot.motion.keyframes, [{ camera_x: 6, t: 1 }, { t: 2 }])
})

test('minors in a public place need guardian consent and a permit when filmed with equipment', () => {
  const plan = normalizeProduction({
    talent_minor: true,
    locations: [{ id: 'strada', place: 'street', public: true, permit_status: 'unknown' }],
    operators_available: { solo: true, helper_count: 0 }
  })
  const shoot = normalizeShoot({ location_id: 'strada', motion: { rig: 'tripod' } }, plan)
  assert.equal(shoot.subjects.minor_present, true)
  assert.equal(shoot.guardian_consent_required, true)
  assert.equal(shoot.requires_release, true)
  assert.equal(shoot.permit_unknown, true)
  assert.equal(shoot.requires_permit, true)
  assert.equal(shoot.bystander_risk, true)
})

test('a granted permit clears the permit flags for a public location', () => {
  const plan = normalizeProduction({
    locations: [{ id: 'parc', place: 'park', public: true, permit_status: 'granted' }]
  })
  const shoot = normalizeShoot({ location_id: 'parc', motion: { rig: 'tripod' } }, plan)
  assert.equal(shoot.requires_permit, false)
  assert.equal(shoot.permit_unknown, false)
})

test('a scene names only the locations of its plan, else the first one', () => {
  const plan = normalizeProduction({
    locations: [
      { id: 'sala', place: 'home' },
      { id: 'parc', place: 'park' }
    ]
  })
  assert.equal(normalizeShoot({ location_id: 'parc' }, plan).location_id, 'parc')
  assert.equal(normalizeShoot({ location_id: 'nowhere' }, plan).location_id, 'sala')
  assert.equal(createLocation(plan.locations).id, 'loc-3')
})

test('a motion keeps within its rig and preset limits, as the server fits it', () => {
  const plan = normalizeProduction({
    locations: [{ id: 'parc', place: 'park' }, { id: 'sala', place: 'studio', public: true }],
    operators_available: { solo: true, helper_count: 1 }
  })
  const motionFor = (location, motion, seconds = 5) =>
    normalizeShoot({ location_id: location, motion }, plan, undefined, seconds).motion
  assert.deepEqual(motionFor('parc', { preset: 'walk_selfie', rig: 'selfie_stick', params: { distance_m: 3 } }, 2).params.distance_m, 1.8)
  assert.equal(motionFor('parc', { preset: 'tripod_tilt', rig: 'tripod', params: { angle_deg: 45 } }, 1).params.angle_deg, 20)
  assert.equal(motionFor('parc', { preset: 'static_tripod', rig: 'tripod', params: { angle_deg: 90, distance_m: 4 } }).params.angle_deg, 90)
  assert.equal(motionFor('sala', { preset: 'helper_lead' }).preset, 'static_tripod', 'helper_lead stays out of a public studio')
  const privateStudio = normalizeProduction({
    locations: [{ id: 'acasa', place: 'studio' }],
    operators_available: { solo: true, helper_count: 1 }
  })
  assert.equal(normalizeShoot({ location_id: 'acasa', motion: { preset: 'helper_lead' } }, privateStudio).motion.preset, 'helper_lead')
})

test('a preset outside its duration range is held to that range', () => {
  assert.equal(fitMotionDuration('helper_push_in', 8), 6)
  assert.equal(fitMotionDuration('helper_push_in', 1.5), 3)
  assert.equal(fitMotionDuration('static_tripod', 8), 8)
})

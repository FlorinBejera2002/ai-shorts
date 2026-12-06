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

const { GEAR_CHECKS, GUARDIAN_CHECK, PLACE_CHECKS, SHOOT_GEAR_CHECKS, SHOOT_PLACE_CHECKS, filmingChecklist } =
  await loadTypeScriptModule('../src/lib/filming-checklist.ts')
const { LIGHT_PRESETS } = await loadTypeScriptModule('../src/lib/light-presets.ts')

/** A street or park, or any place marked public, is outdoors. */
const isOutdoor = (location) => location.public || ['street', 'park'].includes(location.place)
const checklist = (scripts, needs = null) => filmingChecklist(scripts, { presets: LIGHT_PRESETS, needs, isOutdoor })
const ids = (items) => items.map((item) => item.id)
const scene = (source) => ({ shoot: { light: { source } } })

test('a private shoot lists the basic gear and the scripts own suggestions once', () => {
  const items = checklist([
    { snapshot: { equipment_suggestions: ['Tripod', ' tripod ', ''], filming_tips: ['Face the window'] } },
    { snapshot: { equipment_suggestions: ['Lavalier mic', 7], filming_tips: ['face the window', 'Smile'] } }
  ])
  assert.deepEqual(ids(items), [
    ...GEAR_CHECKS,
    'gear:tripod',
    'gear:lavalier mic',
    'tips:face the window',
    'tips:smile'
  ])
  assert.equal(items.find((item) => item.id === 'gear:tripod').text, 'Tripod')
})

test('a public place adds its own checks between the gear and the tips', () => {
  const items = checklist([
    { snapshot: { setup: { place: 'private' }, filming_tips: ['Smile'] } },
    { snapshot: { setup: { place: 'public' } } }
  ])
  assert.deepEqual(ids(items), [...GEAR_CHECKS, ...PLACE_CHECKS, 'tips:smile'])
})

test('scripts saved before the checklist still give the basic gear', () => {
  assert.deepEqual(ids(checklist([{}, { snapshot: {} }])), [...GEAR_CHECKS])
})

test('a plan with a public location adds the place checks, and a minor adds a blocking guardian check', () => {
  const plan = {
    talent_minor: true,
    locations: [
      { id: 'home', public: false },
      { id: 'street', public: true }
    ]
  }
  const items = checklist([{ snapshot: { production: plan, setup: { place: 'private' } } }])
  assert.deepEqual(ids(items), [...GEAR_CHECKS, ...PLACE_CHECKS, GUARDIAN_CHECK])
  assert.equal(items.find((item) => item.id === GUARDIAN_CHECK).blocking, true)
})

test('a minor at a private location adds no guardian check', () => {
  const plan = { talent_minor: true, locations: [{ id: 'home', public: false }] }
  const items = checklist([{ snapshot: { production: plan } }])
  assert.deepEqual(ids(items), [...GEAR_CHECKS])
})

test('a plan without a public location or a minor adds no place checks', () => {
  const plan = { talent_minor: false, locations: [{ id: 'home', public: false }] }
  const items = checklist([{ snapshot: { production: plan } }])
  assert.deepEqual(ids(items), [...GEAR_CHECKS])
})

test('scenes with a shoot block add the kit of their light, each item once across the scripts', () => {
  const items = checklist([
    { snapshot: { scenes: [scene('window'), { shoot: undefined }, scene('night_street')] } },
    { snapshot: { scenes: [scene('window')] } }
  ])
  assert.deepEqual(ids(items), [
    ...GEAR_CHECKS,
    'kit:reflector',
    'kit:blackFlag',
    'kit:ledPanel',
    'kit:clipLamp',
    'kit:tripod',
    'kit:spareBattery',
    'wipes',
    'roomTone',
    'microphone',
    'powerBank',
    'recce'
  ])
  const reflector = items.find((item) => item.id === 'kit:reflector')
  assert.deepEqual(reflector, { id: 'kit:reflector', section: 'gear', check: 'reflector' })
})

test('scripts without a shoot block add no kit, so legacy checklists stay the same', () => {
  const items = checklist([{ snapshot: { scenes: [{ lighting: 'soft_key_left' }] } }])
  assert.deepEqual(ids(items), [...GEAR_CHECKS])
})

const shootScene = (overrides = {}) => ({
  duration_seconds: 20,
  shoot: { light: { source: 'window' }, audio: { capture: 'live_sync' }, ...overrides }
})
const shootDay = (scenes, production) => [{ snapshot: { scenes, production } }]

test('a day with shoot scenes adds the shoot gear and the recce, each once', () => {
  const items = checklist(shootDay([shootScene(), shootScene()]))
  assert.deepEqual(
    items.filter((item) => SHOOT_GEAR_CHECKS.includes(item.check)).map((item) => item.check),
    ['wipes', 'roomTone', 'microphone', 'backupPhone', 'powerBank']
  )
  assert.deepEqual(
    items.filter((item) => SHOOT_PLACE_CHECKS.includes(item.check)).map((item) => item.id),
    ['recce']
  )
})

test('live backup audio adds a clap for sync, and separate sound only in shoot scenes', () => {
  const items = checklist(shootDay([shootScene({ audio: { capture: 'live_backup' } })]))
  assert.equal(items.some((item) => item.id === 'clap'), true)
  assert.equal(checklist(shootDay([shootScene()])).some((item) => item.id === 'clap'), false)
})

test('a public shoot day lists the power bank once, under its place checks', () => {
  const production = { talent_minor: false, locations: [{ id: 'street', public: true }] }
  const items = checklist(shootDay([shootScene()], production))
  const powerBanks = items.filter((item) => item.id === 'powerBank')
  assert.deepEqual(powerBanks.map((item) => item.section), ['place'])
})

test('the storage and battery items carry the day estimate only on a shoot day', () => {
  const needs = { storageGigabytes: 0.4, batteryMinutes: 5 }
  const shootItems = checklist(shootDay([shootScene()]), needs)
  assert.deepEqual(shootItems.find((item) => item.id === 'storage').estimate, { kind: 'storage', gigabytes: 0.4 })
  assert.deepEqual(shootItems.find((item) => item.id === 'battery').estimate, { kind: 'battery', minutes: 5 })
  const legacyItems = checklist([{ snapshot: {} }], needs)
  assert.deepEqual(legacyItems.find((item) => item.id === 'storage'), { id: 'storage', section: 'gear', check: 'storage' })
})

test('a legacy day ignores the estimate and gets none of the shoot items', () => {
  const items = checklist([{ snapshot: { scenes: [{ lighting: 'soft_key_left' }] } }], { storageGigabytes: 1, batteryMinutes: 1 })
  assert.deepEqual(ids(items), [...GEAR_CHECKS])
})

test('an outdoor place that is not public still gets its place checks and a power-bank place item', () => {
  const production = { talent_minor: false, locations: [{ id: 'street', place: 'street', public: false }] }
  const items = checklist(shootDay([shootScene()], production))
  assert.equal(items.some((item) => item.id === 'permission'), true)
  assert.equal(items.find((item) => item.id === 'powerBank').section, 'place')
})

test('each hazard of the shoot blocks gets one place item, and no hazard adds none', () => {
  const scenes = [shootScene({ hazards: ['traffic', 'water'] }), shootScene({ hazards: ['traffic'] })]
  const hazards = checklist(shootDay(scenes)).filter((item) => 'hazard' in item)
  assert.deepEqual(hazards.map((item) => [item.id, item.section, item.hazard]), [
    ['hazard:traffic', 'place', 'traffic'],
    ['hazard:water', 'place', 'water']
  ])
  assert.equal(checklist(shootDay([shootScene({ hazards: [] })])).some((item) => 'hazard' in item), false)
})

test('a separate microphone needs the clap, and a tripod or fixed stand needs its weight', () => {
  const wireless = checklist(shootDay([shootScene({ audio: { capture: 'live_sync', mic: 'lav_wireless' }, motion: { rig: 'tripod' } })]))
  assert.equal(wireless.some((item) => item.id === 'clap'), true)
  assert.equal(wireless.some((item) => item.id === 'tripodWeight'), true)
  const handheld = checklist(shootDay([shootScene({ audio: { capture: 'live_sync', mic: 'phone_internal' }, motion: { rig: 'handheld' } })]))
  assert.equal(handheld.some((item) => item.id === 'clap' || item.id === 'tripodWeight'), false)
})

test('a busy crowd where a shoot scene is filmed adds a row to keep the frame clear', () => {
  const plan = (crowd, id = 'strada') => ({ locations: [{ id, place: 'street', public: true, crowd }] })
  const filmedAt = (location_id) => ({ shoot: { location_id, light: { source: 'sun_direct' } } })
  const shootAt = (crowd, location_id = 'strada') => checklist([{ snapshot: { production: plan(crowd), scenes: [filmedAt(location_id)] } }])
  const busy = shootAt('busy')
  assert.equal(busy.some((item) => item.id === 'crowd' && item.section === 'place'), true)
  assert.equal(shootAt('few').some((item) => item.id === 'crowd'), false)
  assert.equal(shootAt('none').some((item) => item.id === 'crowd'), false)
  assert.equal(checklist([{ snapshot: { production: plan('busy') } }]).some((item) => item.id === 'crowd'), false, 'no shoot scene')
  assert.equal(shootAt('busy', 'other').some((item) => item.id === 'crowd'), false, 'the busy location is not used')
})

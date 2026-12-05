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

const { GEAR_CHECKS, GUARDIAN_CHECK, PLACE_CHECKS, filmingChecklist } = await loadTypeScriptModule(
  '../src/lib/filming-checklist.ts'
)
const { LIGHT_PRESETS } = await loadTypeScriptModule('../src/lib/light-presets.ts')

const checklist = (scripts) => filmingChecklist(scripts, LIGHT_PRESETS)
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
    'kit:spareBattery'
  ])
  const reflector = items.find((item) => item.id === 'kit:reflector')
  assert.deepEqual(reflector, { id: 'kit:reflector', section: 'gear', check: 'reflector' })
})

test('scripts without a shoot block add no kit, so legacy checklists stay the same', () => {
  const items = checklist([{ snapshot: { scenes: [{ lighting: 'soft_key_left' }] } }])
  assert.deepEqual(ids(items), [...GEAR_CHECKS])
})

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

const { GUARDIAN_RELEASE_ID, canFinishDay, isSchedulingBlocked, releaseRequirements } = await loadTypeScriptModule(
  '../src/lib/release-tracker.ts'
)

const location = (id, overrides = {}) => ({
  id,
  label: id,
  place: 'street',
  public: false,
  permit_status: 'unknown',
  noise: 'quiet',
  crowd: 'none',
  ...overrides
})

/** A scene with a shoot block; `subjects` overrides the people in frame. */
const scene = (key, locationId, subjects = {}) => ({
  key,
  locationId,
  shoot: { subjects: { count: 1, bystanders: 'none', minor_present: false, ...subjects }, requires_permit: false }
})

/** A scene whose shoot block needs a permit at its location. */
const permitScene = (key, locationId) => {
  const base = scene(key, locationId)
  return { ...base, shoot: { ...base.shoot, requires_permit: true } }
}

const stateOf = (scenes, locations, talentMinor = false, signed = []) => ({
  requirements: releaseRequirements(scenes, locations, talentMinor),
  signed: new Set(signed)
})

test('scenes without a shoot block need no release', () => {
  assert.deepEqual(releaseRequirements([{ key: 's', locationId: 'home' }], [location('home', { permit_status: 'none_needed' })], true), [])
})

test('bystanders in a scene add an identifiable-people requirement that a tick signs', () => {
  const scenes = [scene('s1', 'street', { bystanders: 'incidental' })]
  const locations = [location('street', { public: true, permit_status: 'granted' })]
  const open = canFinishDay(stateOf(scenes, locations))
  assert.equal(open.canFinish, false)
  assert.deepEqual(
    open.missing.map((item) => [item.id, item.kind]),
    [['people:s1', 'identifiable_people']]
  )
  const ticked = canFinishDay(stateOf(scenes, locations, false, ['people:s1']))
  assert.deepEqual(ticked, { canFinish: true, missing: [] })
})

test('a minor in a public location blocks scheduling its scenes until the guardian signs', () => {
  const scenes = [scene('pub', 'street', {}), scene('home', 'home', {})]
  const locations = [location('street', { public: true, permit_status: 'granted' }), location('home', { permit_status: 'none_needed' })]
  const before = stateOf(scenes, locations, true)
  assert.equal(isSchedulingBlocked(before, 'pub'), true)
  assert.equal(isSchedulingBlocked(before, 'home'), false)
  assert.deepEqual(canFinishDay(before).missing.map((item) => item.id), [GUARDIAN_RELEASE_ID])
  const signed = stateOf(scenes, locations, true, [GUARDIAN_RELEASE_ID])
  assert.equal(isSchedulingBlocked(signed, 'pub'), false)
  assert.equal(canFinishDay(signed).canFinish, true)
})

test('a minor at a private location must still have consent before the day finishes, without blocking scheduling', () => {
  const scenes = [scene('home', 'home', {})]
  const state = stateOf(scenes, [location('home', { permit_status: 'none_needed' })], true)
  assert.equal(isSchedulingBlocked(state, 'home'), false)
  assert.deepEqual(canFinishDay(state).missing.map((item) => item.id), [GUARDIAN_RELEASE_ID])
})

test('a minor declared in one scene only needs consent for that scene', () => {
  const scenes = [scene('with', 'home', { minor_present: true }), scene('without', 'home', {})]
  const state = stateOf(scenes, [location('home', { permit_status: 'none_needed' })], false)
  const guardian = state.requirements.find((item) => item.id === GUARDIAN_RELEASE_ID)
  assert.deepEqual(guardian.sceneKeys, ['with'])
})

test('an outdoor location needs a permit: unknown and requested are missing, granted is signed, none needed adds nothing', () => {
  const scenes = [permitScene('a', 'park'), permitScene('b', 'roof'), scene('c', 'home', {})]
  const locations = [
    location('park', { place: 'park', permit_status: 'requested' }),
    location('roof', { place: 'rooftop', permit_status: 'granted' }),
    location('home', { permit_status: 'none_needed' })
  ]
  const requirements = releaseRequirements(scenes, locations, false)
  assert.deepEqual(
    requirements.map((item) => [item.id, item.status]),
    [
      ['permit:park', 'missing'],
      ['permit:roof', 'signed']
    ]
  )
  assert.deepEqual(
    canFinishDay(stateOf(scenes, locations)).missing.map((item) => item.id),
    ['permit:park']
  )
})

test('an outdoor location whose filmed scenes need no permit asks for none', () => {
  const scenes = [scene('walk', 'street', {})]
  const state = stateOf(scenes, [location('street', { place: 'street', permit_status: 'unknown' })])
  assert.deepEqual(state.requirements, [])
  assert.equal(canFinishDay(state).canFinish, true)
})

test('a permit that is still missing does not block scheduling', () => {
  const scenes = [permitScene('a', 'park')]
  const state = stateOf(scenes, [location('park', { place: 'park', permit_status: 'unknown' })])
  assert.equal(isSchedulingBlocked(state, 'a'), false)
  assert.equal(canFinishDay(state).canFinish, false)
})

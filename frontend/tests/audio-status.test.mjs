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

const { audioSituationOf, audioStatusOf } = await loadTypeScriptModule('../src/lib/audio-status.ts')

const quiet = {
  dialogue: true,
  capture: 'live_sync',
  mic: 'lav_wireless',
  wind: 'none',
  noise: 'quiet',
  crowd: 'none',
  outdoor: false,
  moving: false
}
const situation = (changes) => ({ ...quiet, ...changes })

test('a quiet indoor scene with a wireless lavalier is good without reasons', () => {
  assert.deepEqual(audioStatusOf(quiet), { status: 'good', reasons: [] })
})

test('a scene without dialogue needs no lavalier or ADR', () => {
  assert.deepEqual(audioStatusOf(situation({ dialogue: false, crowd: 'busy', noise: 'busy', mic: 'phone_internal' })), {
    status: 'good',
    reasons: []
  })
})

test('wind outdoors asks for a windscreen and stays good at low strength', () => {
  assert.deepEqual(audioStatusOf(situation({ outdoor: true, wind: 'low' })), {
    status: 'good',
    reasons: ['windscreen']
  })
})

test('high wind with live dialogue outdoors is risky and asks for voice-over', () => {
  assert.deepEqual(audioStatusOf(situation({ outdoor: true, wind: 'high' })), {
    status: 'risky',
    reasons: ['windscreen', 'voice_over']
  })
})

test('high wind does not count against a scene recorded as voice-over', () => {
  assert.deepEqual(audioStatusOf(situation({ outdoor: true, wind: 'high', capture: 'voice_over' })), {
    status: 'good',
    reasons: ['windscreen']
  })
})

test('a crowd with a phone or shotgun mic is risky and asks for a lavalier', () => {
  assert.deepEqual(audioStatusOf(situation({ crowd: 'few', mic: 'shotgun' })), {
    status: 'risky',
    reasons: ['lav_mic']
  })
})

test('an ambient room keeps its live line, only a busy place plans ADR', () => {
  assert.deepEqual(audioStatusOf(situation({ noise: 'ambient' })), { status: 'good', reasons: [] })
})

test('a walking shot with a phone mic needs a wireless lavalier even with no crowd', () => {
  assert.deepEqual(audioStatusOf(situation({ moving: true, mic: 'phone_internal' })), {
    status: 'risky',
    reasons: ['lav_mic']
  })
  assert.equal(audioStatusOf(situation({ moving: true })).status, 'good')
})

test('a busy location with live dialogue plans ADR', () => {
  assert.deepEqual(audioStatusOf(situation({ noise: 'busy' })), { status: 'adr_needed', reasons: ['adr'] })
})

test('a scene already captured as ADR pickup needs ADR', () => {
  assert.deepEqual(audioStatusOf(situation({ capture: 'adr_pickup' })), { status: 'adr_needed', reasons: ['adr'] })
})

test('ADR outranks the other risks when several apply', () => {
  const band = audioStatusOf(situation({ outdoor: true, wind: 'high', crowd: 'busy', mic: 'phone_internal', noise: 'busy' }))
  assert.equal(band.status, 'adr_needed')
  assert.deepEqual(band.reasons, ['windscreen', 'voice_over', 'lav_mic', 'adr'])
})

test('the situation reads the crowd of the location and the audio of the shoot block', () => {
  const shoot = {
    location_id: 'piata',
    motion: { preset: 'static_tripod' },
    audio: { capture: 'live_sync', mic: 'lav_wireless', wind: 'low', noise: 'ambient' }
  }
  const production = {
    locations: [{ id: 'piata', crowd: 'few' }]
  }
  assert.deepEqual(audioSituationOf({ shoot, production, dialogue: true, outdoor: true }), {
    dialogue: true,
    capture: 'live_sync',
    mic: 'lav_wireless',
    wind: 'low',
    noise: 'ambient',
    crowd: 'few',
    outdoor: true,
    moving: false
  })
})

test('a location missing from the plan counts as having no crowd', () => {
  const shoot = { location_id: 'lipsa', motion: { preset: 'static_tripod' }, audio: { capture: 'live_sync', mic: 'shotgun', wind: 'none', noise: 'quiet' } }
  assert.equal(audioSituationOf({ shoot, production: undefined, dialogue: true, outdoor: false }).crowd, 'none')
})

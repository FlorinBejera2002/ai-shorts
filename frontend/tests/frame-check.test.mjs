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
  const errors = (transpiled.diagnostics ?? []).filter((item) => item.category === ts.DiagnosticCategory.Error)
  assert.deepEqual(errors, [], `${relativePath} should transpile cleanly`)
  return import(`data:text/javascript;base64,${Buffer.from(transpiled.outputText).toString('base64')}`)
}

const { checkFrame, checkPanRate } = await loadTypeScriptModule('../src/lib/frame-check.ts')
const { expandMotion, HEAD_TOP_M, MOTION_LENS_MM, MOTION_SENSOR_HEIGHT_MM, MOTION_FRAME_ASPECT } = await loadTypeScriptModule(
  '../src/lib/motion-presets.ts'
)

const setup = {
  lensMm: MOTION_LENS_MM,
  sensorHeightMm: MOTION_SENSOR_HEIGHT_MM,
  aspect: MOTION_FRAME_ASPECT,
  headTopM: HEAD_TOP_M,
  eis: false
}

const move = (presetId, overrides = {}) => ({
  presetId,
  rig: 'tripod',
  side: 'right',
  distanceM: 2,
  angleDeg: 20,
  seconds: 3,
  seed: 'frame',
  ...overrides
})

/** A keyframe with the camera at the framed start and a subject at the given offset. */
const framedKeyframe = (overrides = {}) => ({
  t: 0,
  camera_x: 0,
  camera_height: 1.55,
  camera_z: -1.8,
  camera_yaw: 0,
  camera_pitch: -18.2,
  subject_x: 0,
  subject_z: 0,
  ...overrides
})

test('a still framed shot passes every check', () => {
  assert.deepEqual(checkFrame(expandMotion(move('static_tripod')), setup), [])
})

test('a tracking push-in keeps the subject centred and the head in the band', () => {
  assert.deepEqual(checkFrame(expandMotion(move('helper_push_in', { rig: 'gimbal', distanceM: 2 })), setup), [])
})

test('a pan takes the subject off the middle of the frame', () => {
  const warnings = checkFrame(expandMotion(move('tripod_pan', { angleDeg: 30 })), setup)
  assert.deepEqual(warnings.map((warning) => warning.kind), ['subject_off_centre'])
  assert.ok(warnings[0].t > 0, 'a pan starts centred')
})

test('a tilt past the band lifts the head out of the top 15 percent', () => {
  const warnings = checkFrame(expandMotion(move('tripod_tilt', { angleDeg: 30, side: 'left' })), setup)
  assert.ok(warnings.some((warning) => warning.kind === 'head_out_of_band'))
})

test('a subject beside the middle fails the 8 percent tolerance', () => {
  const warnings = checkFrame([framedKeyframe({ subject_x: 0.5 })], setup)
  assert.deepEqual(warnings, [{ kind: 'subject_off_centre', t: 0 }])
})

test('stabilisation needs a 10 percent margin at the sides', () => {
  const frame = framedKeyframe({ subject_x: 0.5 })
  assert.deepEqual(checkFrame([frame], { ...setup, eis: true }).map((warning) => warning.kind), [
    'subject_off_centre',
    'eis_margin'
  ])
})

test('a subject behind the camera fails every framing check', () => {
  const kinds = checkFrame([framedKeyframe({ camera_z: 2 })], setup).map((warning) => warning.kind)
  assert.deepEqual(kinds, ['subject_off_centre', 'head_out_of_band'])
})

test('each kind of problem reports its first keyframe only', () => {
  const frames = [framedKeyframe({ t: 0 }), framedKeyframe({ t: 0.5, subject_x: 0.5 }), framedKeyframe({ t: 1, subject_x: 0.5 })]
  assert.deepEqual(checkFrame(frames, setup), [{ kind: 'subject_off_centre', t: 0.5 }])
})

test('a pan faster than 120 degrees a second warns of rolling shutter where it first shows', () => {
  const fast = [0, 0.1, 0.2].map((t) => ({ t, camera_yaw: t * 500 }))
  assert.deepEqual(checkPanRate(fast), [{ kind: 'rolling_shutter', t: 0.1 }])
  const calm = [0, 0.1, 0.2].map((t) => ({ t, camera_yaw: t * 50 }))
  assert.deepEqual(checkPanRate(calm), [])
})

test('a pan across north takes the short turn', () => {
  const across = [
    { t: 0, camera_yaw: 170 },
    { t: 0.1, camera_yaw: -170 }
  ]
  assert.deepEqual(checkPanRate(across), [{ kind: 'rolling_shutter', t: 0.1 }])
})

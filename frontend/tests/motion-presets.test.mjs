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

const { expandMotion, headFramingPitch, HEAD_TARGET_EIS_Y, easeInOut } = await loadTypeScriptModule('../src/lib/motion-presets.ts')

const move = (presetId, overrides = {}) => ({
  presetId,
  rig: 'handheld',
  side: 'right',
  distanceM: 2,
  angleDeg: 20,
  seconds: 4,
  seed: 'scene-1',
  ...overrides
})

const first = (frames) => frames[0]
const last = (frames) => frames[frames.length - 1]

test('keyframes are sampled every tenth of a second from 0 to the end', () => {
  const frames = expandMotion(move('helper_side_track', { seconds: 4 }))
  assert.equal(frames.length, 41)
  assert.equal(first(frames).t, 0)
  assert.equal(last(frames).t, 4)
  assert.ok(frames.every((frame, index) => Math.abs(frame.t - index / 10) < 1e-9))
})

test('a tripod move is still: the rig adds no shake', () => {
  const frames = expandMotion(move('static_tripod', { rig: 'tripod', seconds: 3 }))
  assert.ok(frames.every((frame) => frame.camera_x === 0 && frame.camera_z === frames[0].camera_z))
  assert.ok(frames.every((frame) => frame.camera_yaw === 0))
})

test('handheld shake repeats for the same scene and differs between scenes', () => {
  const again = expandMotion(move('static_tripod', { rig: 'handheld', seconds: 2 }))
  const same = expandMotion(move('static_tripod', { rig: 'handheld', seconds: 2 }))
  const other = expandMotion(move('static_tripod', { rig: 'handheld', seconds: 2, seed: 'scene-2' }))
  assert.deepEqual(again, same)
  assert.notDeepEqual(again, other)
  assert.ok(again.some((frame) => frame.camera_x !== 0), 'handheld shake moves the camera')
})

test('a side track slides the camera while the subject stays put and the camera keeps its aim', () => {
  const frames = expandMotion(move('helper_side_track', { rig: 'slider', distanceM: 2.5, seconds: 3 }))
  assert.ok(Math.abs(last(frames).camera_x - 2.5) < 1e-9)
  assert.ok(frames.every((frame) => frame.subject_x === 0 && frame.subject_z === 0))
  assert.ok(last(frames).camera_yaw > 0, 'the camera turns back to face the subject from the right')
  assert.ok(Math.abs(first(frames).camera_yaw) < 1e-9)
})

test('a push in brings the camera from its far mark to the framed distance', () => {
  const frames = expandMotion(move('helper_push_in', { rig: 'gimbal', distanceM: 2, seconds: 4 }))
  // The gimbal adds a few millimetres of shake, so the path is checked within that.
  assert.ok(Math.abs(first(frames).camera_z - -3.8) < 0.01)
  assert.ok(Math.abs(last(frames).camera_z - -1.8) < 0.01)
  const distances = frames.map((frame) => -frame.camera_z)
  assert.ok(distances.every((value, index) => index === 0 || value <= distances[index - 1] + 0.01))
})

test('a tripod pan turns the camera right without moving it', () => {
  const frames = expandMotion(move('tripod_pan', { rig: 'tripod', side: 'right', angleDeg: 20, seconds: 2 }))
  assert.ok(Math.abs(last(frames).camera_yaw + 20) < 1e-9)
  assert.ok(frames.every((frame) => frame.camera_x === 0 && frame.camera_z === first(frames).camera_z))
})

test('a tripod tilt looks up on the right side and keeps the head framing as its base', () => {
  const frames = expandMotion(move('tripod_tilt', { rig: 'tripod', side: 'right', angleDeg: 20, seconds: 2 }))
  const base = headFramingPitch(1.55, 1.8)
  assert.ok(Math.abs(first(frames).camera_pitch - base) < 1e-9)
  assert.ok(Math.abs(last(frames).camera_pitch - (base + 20)) < 1e-9)
})

test('a framed camera tilts down to put the head near the top of the frame', () => {
  const pitch = headFramingPitch(1.55, 1.8)
  assert.ok(pitch < 0, 'a camera at 1.55 m tilts down to frame the head high in the frame')
  assert.ok(headFramingPitch(1.55, 1.8, HEAD_TARGET_EIS_Y) > pitch, 'stabilisation sits the head lower, so the camera tilts less')
})

test('a walking selfie keeps the camera at a selfie stick reach in front of the presenter', () => {
  const frames = expandMotion(move('walk_selfie', { rig: 'selfie_stick', distanceM: 1.8, seconds: 2 }))
  assert.ok(frames.every((frame) => Math.abs(frame.camera_z - (frame.subject_z - 1)) < 0.02), "shake stays within 2 cm")
  assert.ok(Math.abs(last(frames).subject_z) < 1e-9, 'the presenter walks towards the camera')
})

test('a hand-held selfie keeps the phone at arm length', () => {
  const frames = expandMotion(move('walk_selfie', { rig: 'handheld', distanceM: 1.8, seconds: 2 }))
  assert.ok(frames.every((frame) => Math.abs(frame.camera_z - (frame.subject_z - 0.6)) < 0.03))
})

test('a steady expansion leaves out the shake and the walking bob', () => {
  const frames = expandMotion(move('helper_follow_behind', { rig: 'handheld', distanceM: 2.8, seconds: 2, steady: true }))
  assert.ok(frames.every((frame) => Math.abs(frame.camera_height - frames[0].camera_height) < 1e-9))
})

test('easing starts and ends slowly', () => {
  assert.equal(easeInOut(0), 0)
  assert.equal(easeInOut(1), 1)
  assert.equal(easeInOut(0.5), 0.5)
  assert.ok(easeInOut(0.1) < 0.1)
})

test('a custom move plays its own keyframes in time order', () => {
  const frames = expandMotion({
    presetId: 'custom',
    rig: 'tripod',
    side: 'left',
    distanceM: 0,
    angleDeg: 0,
    seconds: 3,
    seed: 'custom',
    customKeyframes: [{ t: 2, camera_x: 1 }, { t: 0, camera_x: 0 }]
  })
  assert.deepEqual(frames.map((frame) => frame.t), [0, 2])
})

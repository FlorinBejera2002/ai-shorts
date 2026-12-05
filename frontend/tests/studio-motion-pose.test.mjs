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

const { angleBetween, keyframeAt, lookAxes, placePath, posedVisualization } = await loadTypeScriptModule(
  '../src/components/script/studio/studio-motion-pose.ts'
)
const { expandMotion } = await loadTypeScriptModule('../src/lib/motion-presets.ts')
const { motionPathOf } = await loadTypeScriptModule('../src/lib/motion-path.ts')

const close = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-9, `${message}: ${actual}`)

/** A still camera at the start of a push-in: 1.8 m in front of the subject, at eye height. */
const startFrame = {
  t: 0,
  camera_x: 0,
  camera_height: 1.55,
  camera_z: -1.8,
  camera_yaw: 0,
  camera_pitch: 0,
  subject_x: 0,
  subject_z: 0
}

function baseVisualization(subjectPosition) {
  return {
    scene: {
      subjectPosition,
      aimOffset: { x: 0, y: 1.38, z: 0 },
      subjectAdvance: 0.4
    },
    camera: {
      position: { x: 0, y: 0, z: 0 },
      forward: { x: 0, y: 0, z: 1 },
      right: { x: 1, y: 0, z: 0 },
      up: { x: 0, y: 1, z: 0 },
      aimPoint: { x: 0, y: 0, z: 0 }
    },
    horizontalFov: 40,
    verticalFov: 60,
    light: { position: { x: 0, y: 0, z: 0 }, key: 1, fill: 1, rim: 1 }
  }
}

test('keyframes blend between the samples either side of a playback time and hold at the ends', () => {
  const keyframes = [
    { ...startFrame, t: 0, camera_x: 0 },
    { ...startFrame, t: 0.1, camera_x: 1 }
  ]
  close(keyframeAt(keyframes, 0.05).camera_x, 0.5, 'Halfway between two samples')
  close(keyframeAt(keyframes, -1).camera_x, 0, 'Before the first sample holds the first')
  close(keyframeAt(keyframes, 5).camera_x, 1, 'After the last sample holds the last')
})

test('a yaw blends the short way round, across the 180 degree line', () => {
  const keyframes = [
    { ...startFrame, t: 0, camera_yaw: 170 },
    { ...startFrame, t: 1, camera_yaw: -170 }
  ]
  close(keyframeAt(keyframes, 0.5).camera_yaw, 180, 'A 20 degree turn through 180, not a 340 degree one')
  close(angleBetween(0, 270), -90, 'A quarter turn to the right is -90')
  close(angleBetween(350, 10), 20, 'Crossing zero is a 20 degree turn')
})

test('the camera axes are unit vectors at right angles for any yaw and pitch', () => {
  const { forward, right, up } = lookAxes(30, 10)
  const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z
  close(dot(forward, forward), 1, 'Forward is a unit vector')
  close(dot(right, right), 1, 'Right is a unit vector')
  close(dot(up, up), 1, 'Up is a unit vector')
  close(dot(forward, right), 0, 'Forward and right are at right angles')
  close(dot(forward, up), 0, 'Forward and up are at right angles')
  close(dot(right, up), 0, 'Right and up are at right angles')
  close(right.x, Math.cos((30 * Math.PI) / 180), 'Yaw 30 turns right to the left of yaw 0')
})

test('a posed camera stands at the subject plus the keyframe offset and looks at the subject', () => {
  const origin = { x: 1, y: 0, z: 2 }
  const yaw = 20
  const radians = (yaw * Math.PI) / 180
  const frame = {
    ...startFrame,
    camera_x: 1.8 * Math.sin(radians),
    camera_z: -1.8 * Math.cos(radians),
    camera_yaw: yaw
  }
  const posed = posedVisualization(baseVisualization(origin), [frame], 0)
  close(posed.camera.position.x, origin.x + frame.camera_x, 'Camera x follows the subject')
  close(posed.camera.position.z, origin.z + frame.camera_z, 'Camera z follows the subject')
  close(posed.camera.position.y, 1.55, 'Camera height is the keyframe height')
  close(posed.camera.forward.x, -Math.sin(radians), 'Forward turns to the subject')
  close(posed.camera.forward.z, Math.cos(radians), 'Forward turns to the subject')
  assert.deepEqual(posed.scene.subjectPosition, origin, 'The subject stays on its mark')
  assert.equal(posed.scene.subjectAdvance, 0, 'A moving camera needs no walk-in advance')
  assert.equal(posed.horizontalFov, 40, 'The lens and light are kept from the base')
})

test('a walking subject moves with its keyframes from the subject position', () => {
  const frame = { ...startFrame, subject_x: 0.5, subject_z: 1 }
  const posed = posedVisualization(baseVisualization({ x: 0, y: 0, z: 0 }), [frame], 0)
  assert.deepEqual(
    [posed.scene.subjectPosition.x, posed.scene.subjectPosition.z],
    [0.5, 1],
    'The subject is where its keyframe puts it'
  )
})

test('a path moves with its subject: marks and reference points shift by the origin', () => {
  const keyframes = expandMotion({
    presetId: 'helper_push_in',
    rig: 'handheld',
    side: 'right',
    distanceM: 2,
    angleDeg: 0,
    seconds: 4,
    seed: 'scene-1',
    eis: false
  })
  const path = motionPathOf(keyframes)
  const placed = placePath(path, { x: 1, y: 0, z: 2 })
  close(placed.marks[0].x, path.marks[0].x + 1, 'Mark A shifts in x')
  close(placed.marks[2].z, path.marks[2].z + 2, 'Mark C shifts in z')
  close(placed.ticks[3].x, path.ticks[3].x + 1, 'Reference points shift in x')
  assert.equal(placed.durationS, path.durationS, 'Timing is unchanged')
  assert.equal(placed.marks[1].id, 'B', 'Marks keep their letters')
})

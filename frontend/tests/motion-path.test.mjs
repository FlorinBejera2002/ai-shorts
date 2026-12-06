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

const { motionPathOf } = await loadTypeScriptModule('../src/lib/motion-path.ts')
const { expandMotion } = await loadTypeScriptModule('../src/lib/motion-presets.ts')

const move = (presetId, overrides = {}) => ({
  presetId,
  rig: 'slider',
  side: 'right',
  distanceM: 2.4,
  angleDeg: 0,
  seconds: 4,
  seed: 'path',
  ...overrides
})

test('an empty move has no path', () => {
  assert.equal(motionPathOf([]), null)
})

test('a still camera is one hold on mark A with no walking speed', () => {
  const path = motionPathOf(expandMotion(move('static_tripod', { rig: 'tripod' })))
  assert.deepEqual(path.steps, [{ kind: 'hold', mark: 'A', seconds: 4 }])
  assert.equal(path.distanceM, 0)
  assert.equal(path.walkingSpeedMps, 0)
  assert.deepEqual(path.marks.map((mark) => mark.id), ['A', 'B', 'C'])
  assert.equal(path.marks[0].x, path.marks[2].x)
})

test('a side track walks from A through B to C in its seconds', () => {
  const path = motionPathOf(expandMotion(move('helper_side_track', { seconds: 4 })))
  assert.deepEqual(path.steps, [
    { kind: 'start', mark: 'A', seconds: 0 },
    { kind: 'walk', mark: 'B', seconds: 2 },
    { kind: 'walk', mark: 'C', seconds: 2 }
  ])
  assert.ok(Math.abs(path.distanceM - 2.4) < 0.05, `distance ${path.distanceM}`)
  assert.ok(Math.abs(path.walkingSpeedMps - 0.6) < 0.02)
  assert.ok(Math.abs(path.marks[0].x) < 1e-9)
  assert.ok(Math.abs(path.marks[2].x - 2.4) < 0.05)
  assert.ok(Math.abs(path.marks[1].x - 1.2) < 0.05, 'B is halfway along the path')
})

test('the path lists a tick every half second, from the start to the end', () => {
  const path = motionPathOf(expandMotion(move('helper_side_track', { seconds: 3 })))
  assert.deepEqual(path.ticks.map((tick) => tick.t), [0, 0.5, 1, 1.5, 2, 2.5, 3])
  assert.equal(path.durationS, 3)
})

test('keyframes given out of order still read in time order', () => {
  const path = motionPathOf([
    { t: 1, camera_x: 1, camera_z: 0 },
    { t: 0, camera_x: 0, camera_z: 0 }
  ])
  assert.equal(path.marks[0].x, 0)
  assert.equal(path.marks[2].x, 1)
  assert.equal(path.walkingSpeedMps, 1)
})

test('sparse custom keyframes are sampled at the keyframe nearest in time', () => {
  const path = motionPathOf([
    { t: 0, camera_x: 0, camera_z: 0 },
    { t: 2, camera_x: 1, camera_z: 0 },
    { t: 4, camera_x: 2, camera_z: 0 }
  ])
  assert.equal(path.marks[1].x, 1, 'B is the keyframe at 2 s')
  assert.equal(path.ticks.find((tick) => tick.t === 0.5).x, 0)
  assert.equal(path.ticks.find((tick) => tick.t === 2.5).x, 1)
})

test('a handoff holds on A, is cut at B and holds on B', () => {
  const path = motionPathOf(expandMotion(move('handoff', { seconds: 4 })), { cut: true })
  assert.deepEqual(path.steps.map(({ kind, mark }) => `${kind} ${mark}`), ['hold A', 'cut B', 'hold B'])
  assert.deepEqual(path.steps.map(({ seconds }) => seconds), [2, 0, 2])
  assert.equal(path.walkingSpeedMps, 0)
})

test('a still move without a cut is one hold on A', () => {
  const path = motionPathOf(expandMotion(move('handoff', { seconds: 4 })))
  assert.deepEqual(path.steps, [{ kind: 'hold', mark: 'A', seconds: 4 }])
})

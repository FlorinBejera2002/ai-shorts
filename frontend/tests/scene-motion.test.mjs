import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'

/*
 * Loads a TypeScript module with its relative imports: each dependency is transpiled
 * and imported as a data URL, and the importing module is rewritten to use it.
 */
const loaded = new Map()

async function loadModule(fileUrl) {
  if (loaded.has(fileUrl.href)) return loaded.get(fileUrl.href)
  const transpiled = ts.transpileModule(readFileSync(fileUrl, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    fileName: fileUrl.pathname,
    reportDiagnostics: true
  })
  const errors = (transpiled.diagnostics ?? []).filter((item) => item.category === ts.DiagnosticCategory.Error)
  assert.deepEqual(errors, [], `${fileUrl.pathname} should transpile cleanly`)
  let code = transpiled.outputText
  const specifiers = new Set([...code.matchAll(/from\s+['"](\.\.?\/[^'"]+)['"]/g)].map((match) => match[1]))
  for (const specifier of specifiers) {
    const dependency = await loadModule(new URL(`${specifier}.ts`, fileUrl))
    code = code.split(`'${specifier}'`).join(`'${dependency}'`).split(`"${specifier}"`).join(`"${dependency}"`)
  }
  const dataUrl = `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`
  loaded.set(fileUrl.href, dataUrl)
  return dataUrl
}

const { sceneMotionOf, motionGeometryOf } = await import(await loadModule(new URL('../src/lib/scene-motion.ts', import.meta.url)))

const geometry = { cameraHeight: 1.55, cameraDistance: 1.8 }

/** A shoot block with a motion; the fields not given take the values a rig and a still camera use. */
function shootWith(motion = {}) {
  return {
    motion: {
      version: 1,
      preset: 'static_tripod',
      params: { distance_m: 0, angle_deg: 0, side: 'right' },
      rig: 'tripod',
      operator: { kind: 'none', count: 0 },
      lens: 'wide',
      stabilisation: 'none',
      ...motion
    }
  }
}

const plan = (motion, durationSeconds = 4, sceneNumber = 3) =>
  sceneMotionOf({ shoot: shootWith(motion), durationSeconds, sceneNumber, geometry })

test('a legacy scene and a tripod shot that holds its camera have no move to plan', () => {
  assert.equal(sceneMotionOf({ shoot: undefined, durationSeconds: 4, sceneNumber: 1, geometry }), null)
  assert.equal(plan({}), null)
})

test('a moving subject with a fixed camera is planned and its frame is checked', () => {
  const frames = [0, 0.5, 1, 1.5, 2].map((t) => ({
    t,
    camera_x: 0,
    camera_height: 1.55,
    camera_z: -1.8,
    camera_yaw: 0,
    camera_pitch: 0,
    subject_x: 0.9,
    subject_z: 0
  }))
  const motion = plan({ preset: 'custom', keyframes: frames, rig: 'tripod' }, 2)
  assert.ok(motion, 'the subject walk has a plan')
  assert.equal(motion.moves, true)
  assert.ok(motion.warnings.some((warning) => warning.kind === 'subject_off_centre'))
})

test('a handoff holds on A, is cut at B and holds on B', () => {
  const motion = plan({ preset: 'handoff', rig: 'handheld', operator: { kind: 'two_helpers', count: 2 } }, 4)
  assert.deepEqual(motion.steps.map(({ kind, mark }) => `${kind} ${mark}`), ['hold A', 'cut B', 'hold B'])
})

test('a tripod pan turns the camera through its angle', () => {
  const motion = plan({ preset: 'tripod_pan', params: { distance_m: 0, angle_deg: 30, side: 'right' } }, 3)
  const first = motion.keyframes[0]
  const last = motion.keyframes[motion.keyframes.length - 1]
  assert.ok(Math.abs(last.camera_yaw - first.camera_yaw) > 20, 'the camera yaw changes over the pan')
  assert.equal(motion.path.walkingSpeedMps, 0, 'a pan walks nowhere')
})

test('a pan faster than a phone can make without rolling shutter warns', () => {
  const motion = plan({ preset: 'whip_pan', rig: 'gimbal', params: { distance_m: 0, angle_deg: 200, side: 'right' } }, 1)
  assert.ok(motion.warnings.some((warning) => warning.kind === 'rolling_shutter'))
})

test('the same scene gives the same plan wherever it is asked for', () => {
  const first = plan({ preset: 'handheld_stand_drift', rig: 'handheld' }, 4, 7)
  const second = sceneMotionOf({ shoot: shootWith({ preset: 'handheld_stand_drift', rig: 'handheld' }), durationSeconds: 4, sceneNumber: 7, geometry })
  assert.deepEqual(second, first)
})

test('a camera geometry change moves the path, so the coach and the details must share it', () => {
  const near = plan({ preset: 'helper_push_in', rig: 'handheld', operator: { kind: 'helper', count: 1 }, params: { distance_m: 2, angle_deg: 0, side: 'right' } }, 4)
  const far = sceneMotionOf({
    shoot: shootWith({ preset: 'helper_push_in', rig: 'handheld', operator: { kind: 'helper', count: 1 }, params: { distance_m: 2, angle_deg: 0, side: 'right' } }),
    durationSeconds: 4,
    sceneNumber: 3,
    geometry: { cameraHeight: 1.55, cameraDistance: 2.6 }
  })
  assert.notDeepEqual(near.keyframes[0], far.keyframes[0])
})

test('a move the rig cannot make keeps its reason and draws no camera move', () => {
  const motion = plan({ reason: 'equipment' }, 4)
  assert.equal(motion.reason, 'equipment')
  assert.equal(motion.moves, false)
  assert.deepEqual(motion.warnings, [])
})

test('the camera geometry of a placed camera is its height and horizontal distance', () => {
  assert.deepEqual(motionGeometryOf({ distance: 2.2, height: 1.4, yaw: 0, scene: { camera_height: 1.4, camera_distance: 2.1 } }), {
    cameraHeight: 1.4,
    cameraDistance: 2.1
  })
})

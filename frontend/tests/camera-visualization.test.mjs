import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'

async function loadTypeScriptModule(relativePath) {
  const source = readFileSync(new URL(relativePath, import.meta.url), 'utf8')
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022
    },
    fileName: relativePath,
    reportDiagnostics: true
  })
  const errors = (transpiled.diagnostics ?? []).filter(
    (diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error
  )
  assert.deepEqual(errors, [], relativePath + ' should transpile cleanly')
  return import(
    'data:text/javascript;base64,' +
      Buffer.from(transpiled.outputText).toString('base64')
  )
}

const {
  applyCameraMovement,
  buildCameraVisualization,
  createCameraPose,
  lensYawOf,
  normalizeCameraScene,
  projectCameraSceneAtElapsed,
  projectToFrame
} = await loadTypeScriptModule('../src/lib/camera-visualization.ts')

test('normalizes malformed values into the supported camera envelope', () => {
  assert.deepEqual(
    normalizeCameraScene({
      camera_height: Number.POSITIVE_INFINITY,
      camera_distance: -12,
      camera_yaw: 400,
      camera_pitch: -90,
      lens_mm: 57,
      subject_position: [20, -4, 'not-a-number'],
      camera_movement: 42
    }),
    {
      cameraHeight: 1.55,
      cameraLateralOffset: 0,
      cameraDistance: 0,
      cameraYaw: 360,
      cameraPitch: -25,
      lensMm: 57,
      subjectPosition: { x: 3, y: 0, z: 0 },
      cameraMovement: 'Static',
      cameraMovementType: 'static',
      cameraMovementDirection: 'none',
      lighting: 'soft_key_left',
      lightSource: undefined,
      cameraPanOffset: 0,
      cameraTiltOffset: 0,
      lensScale: 1,
      aimOffset: { x: 0, y: 1.38, z: 0 },
      frameHeightMm: 20.25,
      frameAspect: 16 / 9,
      subjectAdvance: 0,
      pose: 'rest',
      device: 'phone',
      presenter: 'ana'
    }
  )
  assert.equal(
    normalizeCameraScene({ camera_height: Symbol('invalid') }).cameraHeight,
    1.55
  )
})

test('derives the field of view from the focal length and the frame proportions', () => {
  const fov = (lens_mm, frame) =>
    buildCameraVisualization({ lens_mm, ...frame }).horizontalFov
  const landscape = { frame_height_mm: 20.25, frame_aspect: 16 / 9 }
  const portrait = { frame_height_mm: 36, frame_aspect: 9 / 16 }

  assert.ok(Math.abs(fov(24, landscape) - 73.74) < 0.1)
  assert.ok(Math.abs(fov(70, landscape) - 28.84) < 0.1)
  assert.ok(fov(35, portrait) < fov(35, landscape))
})

test('places the camera deterministically around the supplied subject', () => {
  const pose = createCameraPose({
    camera_height: 1.7,
    camera_distance: 2,
    camera_yaw: 30,
    camera_pitch: 0,
    subject_position: [1, 0, 2]
  })

  assert.ok(Math.abs(pose.position.x - 2) < 1e-9)
  assert.ok(Math.abs(pose.position.y - 1.7) < 1e-9)
  assert.ok(Math.abs(pose.position.z - (2 - Math.sqrt(3))) < 1e-9)
  assert.deepEqual(pose.aimPoint, { x: 1, y: 1.38, z: 2 })
})

test('projects the aim point to frame centre and makes pitch observable', () => {
  const aim = (camera_pitch) => {
    const visualization = buildCameraVisualization({
      camera_pitch,
      subject_position: [0.4, 0, 0.7]
    })
    return projectToFrame(visualization.camera.aimPoint, visualization)
  }

  assert.ok(Math.abs(aim(0).x - 0.5) < 1e-8)
  assert.ok(Math.abs(aim(0).y - 0.5) < 1e-8)
  assert.ok(Math.abs(aim(12).y - 0.5) > 0.05)
})

test('a longer lens makes the person larger in the frame', () => {
  const heights = [24, 35, 50, 70].map((lens_mm) => {
    const visualization = buildCameraVisualization({ lens_mm })
    return (
      projectToFrame({ x: 0, y: 1, z: 0 }, visualization).y -
      projectToFrame({ x: 0, y: 1.5, z: 0 }, visualization).y
    )
  })
  assert.ok(heights.every((height, index) => index === 0 || height > heights[index - 1]))
})

test('the main light stands on the side named by the scene', () => {
  const light = (lighting) =>
    buildCameraVisualization({ lighting, subject_position: [1, 0, 2] }).light.position
  assert.ok(light('soft_key_left').x < 1)
  assert.ok(light('window_right').x > 1)
  assert.ok(light('soft_key_left').z < 2)
  assert.ok(light('backlight').z > 2, 'behind the person')
})

test('canonical camera movement uses repeatable geometry without mutating the source', () => {
  const source = {
    camera_yaw: 4,
    camera_pitch: 2,
    camera_distance: 2,
    lens_mm: 35,
    subject_position: [0, 0, 0],
    camera_movement: 'Slow pan left',
    camera_movement_type: 'pan',
    camera_movement_direction: 'left'
  }
  const first = applyCameraMovement(source, 0.25)
  const second = applyCameraMovement(source, 0.25)

  assert.deepEqual(first, second)
  assert.equal(first.camera_yaw, 4)
  assert.equal(first.camera_pan_offset, -2)
  assert.equal(source.camera_yaw, 4)
  assert.deepEqual(source.subject_position, [0, 0, 0])

  const sourcePose = createCameraPose(source)
  const movedPose = createCameraPose(first)
  assert.deepEqual(movedPose.position, sourcePose.position)
  assert.notDeepEqual(movedPose.forward, sourcePose.forward)

  const panRight = applyCameraMovement(
    {
      ...source,
      camera_movement: 'Slow pan right',
      camera_movement_direction: 'right'
    },
    0.25
  )
  assert.equal(panRight.camera_pan_offset, 2)

  const laterPan = applyCameraMovement(source, 0.75)
  assert.ok(laterPan.camera_pan_offset < first.camera_pan_offset)

  const dollyOutEarly = applyCameraMovement(
    {
      ...source,
      camera_movement: 'Depărtare cameră',
      camera_movement_type: 'dolly',
      camera_movement_direction: 'out'
    },
    0.25
  )
  const dollyOutLate = applyCameraMovement(
    {
      ...source,
      camera_movement: 'Depărtare cameră',
      camera_movement_type: 'dolly',
      camera_movement_direction: 'out'
    },
    0.75
  )
  assert.ok(dollyOutEarly.camera_distance > source.camera_distance)
  assert.ok(dollyOutLate.camera_distance > dollyOutEarly.camera_distance)

  const zoomed = applyCameraMovement(
    {
      ...source,
      camera_movement: 'Zoom in',
      camera_movement_type: 'zoom',
      camera_movement_direction: 'in'
    },
    0.25
  )
  assert.equal(zoomed.camera_distance, source.camera_distance)
  assert.ok(
    buildCameraVisualization(zoomed).horizontalFov <
      buildCameraVisualization(source).horizontalFov
  )
})

test('all canonical directions produce the intended deterministic movement', () => {
  const base = {
    camera_distance: 2,
    lens_mm: 35,
    subject_position: [0, 0, 0],
    camera_movement: 'Localized display label'
  }

  const panLeft = applyCameraMovement(
    {
      ...base,
      camera_movement_type: 'pan',
      camera_movement_direction: 'left'
    },
    0.5
  )
  const panRight = applyCameraMovement(
    {
      ...base,
      camera_movement_type: 'pan',
      camera_movement_direction: 'right'
    },
    0.5
  )
  const tiltUp = applyCameraMovement(
    {
      ...base,
      camera_movement_type: 'tilt',
      camera_movement_direction: 'up'
    },
    0.5
  )
  const tiltDown = applyCameraMovement(
    {
      ...base,
      camera_movement_type: 'tilt',
      camera_movement_direction: 'down'
    },
    0.5
  )
  const zoomIn = applyCameraMovement(
    {
      ...base,
      camera_movement_type: 'zoom',
      camera_movement_direction: 'in'
    },
    0.5
  )
  const zoomOut = applyCameraMovement(
    {
      ...base,
      camera_movement_type: 'zoom',
      camera_movement_direction: 'out'
    },
    0.5
  )
  const dollyIn = applyCameraMovement(
    {
      ...base,
      camera_movement_type: 'dolly',
      camera_movement_direction: 'in'
    },
    0.5
  )
  const dollyOut = applyCameraMovement(
    {
      ...base,
      camera_movement_type: 'dolly',
      camera_movement_direction: 'out'
    },
    0.5
  )
  const trackLeft = applyCameraMovement(
    {
      ...base,
      camera_movement_type: 'track',
      camera_movement_direction: 'left'
    },
    0.5
  )
  const handheld = applyCameraMovement(
    {
      ...base,
      camera_movement_type: 'handheld',
      camera_movement_direction: 'none'
    },
    0.25
  )
  const staticScene = applyCameraMovement(
    {
      ...base,
      camera_movement_type: 'static',
      camera_movement_direction: 'none'
    },
    0.5
  )

  assert.equal(panLeft.camera_pan_offset, -4)
  assert.equal(panRight.camera_pan_offset, 4)
  assert.equal(tiltUp.camera_tilt_offset, 2.5)
  assert.equal(tiltDown.camera_tilt_offset, -2.5)
  assert.equal(zoomIn.lens_scale, 1.06)
  assert.equal(zoomOut.lens_scale, 0.94)
  assert.ok(dollyIn.camera_distance < base.camera_distance)
  assert.ok(dollyOut.camera_distance > base.camera_distance)
  assert.ok(trackLeft.subject_position[0] < 0)
  assert.notEqual(handheld.camera_pan_offset, 0)
  assert.equal(staticScene.camera_pan_offset, 0)
  assert.equal(staticScene.camera_tilt_offset, 0)
  assert.equal(staticScene.camera_movement_direction, 'none')
})

test('localized movement labels in every supported language are presentation-only', () => {
  const localizedScenes = [
    ['en', 'Slow pan left', 'pan', 'left'],
    ['ro', 'Filmare din mână', 'handheld', 'none'],
    ['es', 'Inclinación hacia abajo', 'tilt', 'down'],
    ['fr', 'Zoom avant', 'zoom', 'in'],
    ['de', 'Kamerafahrt zurück', 'dolly', 'out'],
    ['it', 'Panoramica a destra', 'pan', 'right'],
    ['pt', 'Inclinação para cima', 'tilt', 'up']
  ]

  for (const [language, label, movementType, direction] of localizedScenes) {
    const input = {
      camera_distance: 2,
      lens_mm: 35,
      subject_position: [0, 0, 0],
      camera_movement: label,
      camera_movement_type: movementType,
      camera_movement_direction: direction
    }
    const localized = applyCameraMovement(input, 0.4)
    const neutral = applyCameraMovement(
      { ...input, camera_movement: 'Unrelated presentation copy' },
      0.4
    )

    assert.deepEqual(
      {
        distance: localized.camera_distance,
        lensScale: localized.lens_scale,
        pan: localized.camera_pan_offset,
        position: localized.subject_position,
        tilt: localized.camera_tilt_offset
      },
      {
        distance: neutral.camera_distance,
        lensScale: neutral.lens_scale,
        pan: neutral.camera_pan_offset,
        position: neutral.subject_position,
        tilt: neutral.camera_tilt_offset
      },
      `${language} display copy must not drive geometry`
    )
  }

  const misleadingLabel = applyCameraMovement(
    {
      camera_movement: 'Pan right',
      camera_movement_type: 'pan',
      camera_movement_direction: 'left'
    },
    0.5
  )
  assert.equal(misleadingLabel.camera_pan_offset, -4)
})

test('elapsed projection preserves paused progress and the completed end pose', () => {
  const scene = {
    camera_movement: 'Pan right',
    camera_movement_type: 'pan',
    camera_movement_direction: 'right'
  }
  const paused = projectCameraSceneAtElapsed(scene, 12.5, 10, 5)
  const stillPaused = projectCameraSceneAtElapsed(scene, 12.5, 10, 5)
  const ended = projectCameraSceneAtElapsed(scene, 15, 10, 5)
  const afterEnd = projectCameraSceneAtElapsed(scene, 99, 10, 5)

  assert.equal(paused.camera_pan_offset, 4)
  assert.deepEqual(stillPaused, paused)
  assert.equal(ended.camera_pan_offset, 8)
  assert.deepEqual(afterEnd, ended)
})

test('every legacy lighting token places its key light on the side it names', () => {
  const sideOf = (lighting) =>
    buildCameraVisualization({ lighting, subject_position: [0, 0, 0] }).light.position
  assert.ok(sideOf('product_softbox').x < 0, 'the product softbox is the left key light')
  assert.ok(sideOf('dramatic_backlight').z > 0, 'the backlight stands behind the person')
  assert.ok(sideOf('flat_daylight').z < -2, 'flat daylight comes from the front')
  assert.ok(sideOf('window_right').x > 0, 'the window is on the right')
})

test('every shoot light source places its light explicitly, not on the default left side', () => {
  const positionOf = (light_source) =>
    buildCameraVisualization({ light_source, lighting: 'soft_key_left', subject_position: [0, 0, 0] }).light.position
  assert.ok(positionOf('kit').x < 0, 'the kit light is the left key light')
  assert.ok(positionOf('window').x > 0, 'the window is on the right')
  assert.ok(positionOf('sun_direct').y > 3, 'a high sun lights from above')
  assert.ok(positionOf('golden').z > 0, 'the low golden sun lights from behind')
  assert.ok(positionOf('blue').z < -2, 'blue hour is diffuse, from the front')
  assert.ok(positionOf('sky_overcast').z < -2, 'overcast is diffuse, from the front')
  assert.ok(positionOf('sky_open_shade').z < -2, 'open shade is diffuse, from the front')
  assert.ok(positionOf('night_street').x < 0, 'a street lamp is on the left')
  assert.ok(positionOf('night_practical').x < 0, 'a practical lamp is on the left')
  assert.ok(positionOf('mixed').x < 0, 'a mixed set falls back to the kit side')
})

test('a legacy script without a shoot plan keeps its side, even when its text is a source name', () => {
  const positionOf = (lighting) =>
    buildCameraVisualization({ lighting, subject_position: [0, 0, 0] }).light.position
  assert.deepEqual(positionOf('window'), positionOf('soft_key_left'), 'window is only a source for shoot plans')
  assert.deepEqual(positionOf('blue'), positionOf('soft_key_left'), 'blue is only a source for shoot plans')
})

test('the shoot plan light source wins over the legacy lighting text of the same scene', () => {
  const positionOf = (light_source) =>
    buildCameraVisualization({ light_source, lighting: 'dramatic_backlight', subject_position: [0, 0, 0] }).light.position
  assert.ok(positionOf('window').x > 0, 'the plan puts the window on the right')
  assert.ok(positionOf('golden').z > 0, 'the plan puts the golden sun behind')
})

test('the lens yaw follows the pan the stage draws, not only the static shot', () => {
  const panned = createCameraPose({ camera_yaw: 30, camera_pan_offset: 20 })
  const still = createCameraPose({ camera_yaw: 30 })
  assert.ok(Math.abs(lensYawOf(still.forward) - 30) < 0.01)
  assert.ok(Math.abs(Math.abs(lensYawOf(panned.forward) - lensYawOf(still.forward)) - 20) < 0.01)
})

test('a free-text lighting keeps the left key light unless its words name another side', () => {
  const positionOf = (lighting) =>
    buildCameraVisualization({ lighting, subject_position: [0, 0, 0] }).light.position
  assert.deepEqual(positionOf('golden hour'), positionOf('soft_key_left'))
  assert.ok(positionOf('light from the back window').z > 0)
})

test('a track on a shoot plan slides the camera along its right while the aim stays on the subject', () => {
  const base = { camera_height: 1.55, camera_distance: 1.8, camera_yaw: 0, camera_pitch: 0, lens_mm: 35, subject_position: [0, 0, 0] }
  const still = buildCameraVisualization(base)
  const tracked = buildCameraVisualization(
    applyCameraMovement({ ...base, camera_movement_type: 'track', camera_movement_direction: 'right', track_moves_camera: true }, 1)
  )
  assert.ok(tracked.camera.position.x > still.camera.position.x, 'the camera moves right')
  assert.deepEqual(tracked.camera.aimPoint, still.camera.aimPoint)
  assert.ok(Math.abs(tracked.scene.subjectPosition.x) < 1e-9, 'the subject does not move')
})

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'

async function loadTypeScriptModule(path) {
  const { outputText } = ts.transpileModule(
    readFileSync(new URL(path, import.meta.url), 'utf8'),
    { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }
  )
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
}

const {
  CAMERA_FOCAL_LENGTHS,
  DEFAULT_FILMING_SETUP,
  FILMING_DEVICES,
  FILMING_FORMATS,
  PRESENTERS,
  SCENE_ROLES,
  SHOT_IDS,
  SPOKEN_WORDS_PER_SECOND,
  availableShots,
  normalizeFilmingSetup,
  placeCamera,
  resolveShot,
  spokenSeconds
} = await loadTypeScriptModule('../src/lib/filming-setup.ts')
const { buildCameraVisualization, projectToFrame } = await loadTypeScriptModule(
  '../src/lib/camera-visualization.ts'
)
const backend = readFileSync(
  new URL('../../backend/internal/scripts/shots.go', import.meta.url),
  'utf8'
)
const messages = Object.fromEntries(
  ['en', 'ro', 'es'].map((locale) => [
    locale,
    JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), 'utf8'))
      .scriptGenerator.filming
  ])
)
const setup = (patch) => ({ ...DEFAULT_FILMING_SETUP, ...patch })

test('the same shot puts each piece of equipment at its own distance', () => {
  const cases = [
    [{ device: 'phone', format: '9:16' }, 1.07],
    [{ device: 'phone', format: '16:9' }, 1.9],
    [{ device: 'camera', sensor: 'full_frame', focalLength: 50, format: '9:16' }, 1.11],
    [{ device: 'camera', sensor: 'full_frame', focalLength: 50, format: '16:9' }, 1.98],
    [{ device: 'camera', sensor: 'aps_c', focalLength: 35, format: '9:16' }, 1.19],
    [{ device: 'camera', sensor: 'aps_c', focalLength: 35, format: '16:9' }, 2.12]
  ]
  for (const [patch, expected] of cases) {
    const { distance } = placeCamera('direct', setup(patch))
    assert.ok(Math.abs(distance - expected) < 0.01, `${JSON.stringify(patch)}: ${distance}`)
  }
})

/** Where a point of the person standing at the origin lands in the frame. */
const inFrame = (point, shot, patch) =>
  projectToFrame(point, buildCameraVisualization(placeCamera(shot, setup(patch)).scene))

test('every format is drawn in its own proportions', () => {
  for (const format of FILMING_FORMATS) {
    const [width, height] = format.split(':').map(Number)
    const { scene, horizontalFov, verticalFov } = buildCameraVisualization(
      placeCamera('direct', setup({ format })).scene
    )
    const tangent = (degrees) => Math.tan((degrees * Math.PI) / 360)
    assert.ok(Math.abs(scene.frameAspect - width / height) < 0.01, format)
    assert.ok(
      Math.abs(tangent(horizontalFov) / tangent(verticalFov) - width / height) < 0.01,
      format
    )
  }
})

test('the face stays inside the frame for every shot that shows it', () => {
  const faceless = ['detail', 'overhead', 'over_shoulder']
  for (const device of FILMING_DEVICES) {
    for (const format of FILMING_FORMATS) {
      for (const shot of availableShots(device).filter((id) => !faceless.includes(id))) {
        const label = `${device} ${format} ${shot}`
        // Chin, forehead and cheeks of the models; the crown may be cropped.
        for (const [x, y] of [
          [0, 1.45],
          [0, 1.65],
          [-0.08, 1.58],
          [0.08, 1.58]
        ]) {
          const point = inFrame({ x, y, z: -0.08 }, shot, { device, format })
          assert.ok(point.depth > 0, label)
          assert.ok(point.x > 0 && point.x < 1 && point.y > 0 && point.y < 1, label)
        }
      }
    }
  }
})

test('only the over-the-shoulder camera films from behind the person', () => {
  // The person faces -z, so a nose closer than the neck means a visible face.
  const facesCamera = (shot) =>
    inFrame({ x: 0, y: 1.55, z: -0.12 }, shot).depth < inFrame({ x: 0, y: 1.55, z: 0 }, shot).depth
  assert.equal(facesCamera('direct'), true)
  assert.equal(facesCamera('over_shoulder'), false)
})

test('the 3D preview films from exactly the placement shown to the person', () => {
  const setups = [
    ...FILMING_DEVICES.filter((device) => device !== 'camera').map((device) => ({ device })),
    ...['full_frame', 'aps_c', 'mft', 'one_inch'].flatMap((sensor) =>
      CAMERA_FOCAL_LENGTHS.map((focalLength) => ({ device: 'camera', sensor, focalLength }))
    )
  ]
  for (const patch of setups) {
    for (const format of FILMING_FORMATS) {
      for (const shot of availableShots(patch.device)) {
        const { scene, distance, height } = placeCamera(shot, setup({ ...patch, format }))
        assert.ok(height <= 2.6, `${shot}: ${height} m fits a room`)
        const { position, aimPoint } = buildCameraVisualization(scene).camera
        const drawn = Math.hypot(
          position.x - aimPoint.x,
          position.y - aimPoint.y,
          position.z - aimPoint.z
        )
        assert.ok(
          Math.abs(drawn - distance) < 0.01,
          `${JSON.stringify(patch)} ${format} ${shot}: ${distance} shown, ${drawn} drawn`
        )
      }
    }
  }
})

test('both characters have every pose of the shots and stay light', () => {
  for (const presenter of PRESENTERS) {
    const file = readFileSync(
      new URL(`../src/assets/characters/${presenter}.glb`, import.meta.url)
    )
    const model = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString('utf8'))
    const nodes = model.nodes.map(({ name }) => name)
    assert.deepEqual(
      model.animations.map(({ name }) => name).sort(),
      ['hold', 'rest', 'table', 'talk'],
      presenter
    )
    for (const name of ['Head', 'L_Forearm', 'R_Forearm', 'Product']) {
      assert.ok(nodes.includes(name), `${presenter}: ${name}`)
    }
    assert.match(model.asset.copyright, /Meshy.*CC BY 4.0/)
    assert.ok(file.length < 1_000_000, presenter)
  }
})

test('scripts without a known shot or setup still open', () => {
  assert.deepEqual(normalizeFilmingSetup(undefined), DEFAULT_FILMING_SETUP)
  assert.deepEqual(
    normalizeFilmingSetup({ device: 'drone', format: '16:9', focalLength: Number.NaN }),
    setup({ format: '16:9' })
  )
  assert.equal(normalizeFilmingSetup({ presenter: 'radu' }).presenter, 'radu')
  assert.equal(normalizeFilmingSetup({ place: 'public' }).place, 'public')
  assert.equal(normalizeFilmingSetup({ place: 'moon' }).place, 'private')
  assert.equal(resolveShot({ shot: 'low', camera_angle: 'Overhead' }), 'low')
  assert.equal(resolveShot({ camera_angle: 'Overhead' }), 'overhead')
  assert.equal(resolveShot({ shot_type: 'extreme_close_up' }), 'close')
  assert.equal(resolveShot({ shot_type: 'medium_close_up', camera_yaw: 25 }), 'three_quarter')
  assert.equal(resolveShot({ camera_angle: 'Nivelul ochilor' }), 'direct')
})

test('estimates speech from words in any supported language', () => {
  assert.equal(spokenSeconds(''), 0)
  assert.equal(spokenSeconds('Știai că așa se face?'), 3)
})

test('the AI vocabulary, the interface and the translations agree', () => {
  const shots = [...backend.matchAll(/\{"(\w+)", "[^"]+", (true|false)\}/g)]
  assert.deepEqual(shots.map(([, id]) => id), [...SHOT_IDS])
  assert.deepEqual(
    shots.filter(([, , webcam]) => webcam === 'true').map(([, id]) => id),
    availableShots('webcam')
  )
  assert.equal(
    Number(backend.match(/spokenWordsPerSecond\s*=\s*([\d.]+)/)[1]),
    SPOKEN_WORDS_PER_SECOND
  )
  for (const [locale, filming] of Object.entries(messages)) {
    assert.deepEqual(Object.keys(filming.shot), [...SHOT_IDS], locale)
    assert.deepEqual(Object.keys(filming.role), [...SCENE_ROLES], locale)
    assert.deepEqual(Object.keys(filming.device), [...FILMING_DEVICES], locale)
    assert.deepEqual(Object.keys(filming.presenter), [...PRESENTERS], locale)
  }
})

test('the ceiling limits a tilted shot indoors, but outdoors the camera keeps its distance', () => {
  const telephoto = setup({ device: 'camera', sensor: 'full_frame', focalLength: 85, format: '16:9' })
  const indoor = placeCamera('overhead', telephoto)
  const outdoor = placeCamera('overhead', telephoto, { indoor: false })
  assert.ok(indoor.distance < 1.8, `indoors the overhead lens stops at the ceiling: ${indoor.distance}`)
  assert.ok(Math.abs(indoor.height - 2.55) < 0.01, `indoors the camera stays under 2.55 m: ${indoor.height}`)
  assert.ok(Math.abs(outdoor.distance - (0.8 * 85) / 20.25) < 0.01, `outdoors: ${outdoor.distance}`)
  assert.ok(outdoor.height > 2.55, `outdoors the camera can hang above 2.55 m: ${outdoor.height}`)
  assert.deepEqual(placeCamera('direct', telephoto), placeCamera('direct', telephoto, { indoor: false }))
})

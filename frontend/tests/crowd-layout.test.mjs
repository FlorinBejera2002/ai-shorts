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

const { CROWD_FIGURE_COUNT, MAX_CROWD_FIGURES, MAX_FEATURED_PEOPLE, layoutCrowd } = await loadTypeScriptModule(
  '../src/lib/crowd-layout.ts'
)

const ROOM = { minX: -20, maxX: 20, minZ: -20, maxZ: 20 }
const SUBJECT = { x: 0, z: 0 }
const CAMERA = { x: 0, z: 6 }

/** A plan with the room, subject and camera; each test overrides what it needs. */
const layout = (overrides = {}) =>
  layoutCrowd({ seed: 7, crowd: 'busy', subject: SUBJECT, camera: CAMERA, bounds: ROOM, featuredCount: 0, ...overrides })

/** Distance from a point to the nearest point of a polyline, written apart from the module under test. */
function distanceToPolyline(point, path) {
  let nearest = Infinity
  for (let index = 1; index < path.length; index++) {
    const [a, b] = [path[index - 1], path[index]]
    const dx = b.x - a.x
    const dz = b.z - a.z
    const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.z - a.z) * dz) / (dx * dx + dz * dz)))
    nearest = Math.min(nearest, Math.hypot(point.x - (a.x + t * dx), point.z - (a.z + t * dz)))
  }
  return nearest
}

test('a crowd level sets the number of figures, and none is empty', () => {
  assert.deepEqual(CROWD_FIGURE_COUNT, { none: 0, few: 12, busy: 24 })
  assert.equal(layout({ crowd: 'none' }).figures.length, 0)
  assert.equal(layout({ crowd: 'few' }).figures.length, 12)
  assert.equal(layout({ crowd: 'busy' }).figures.length, 24)
  assert.ok(MAX_CROWD_FIGURES === 60 && CROWD_FIGURE_COUNT.busy <= MAX_CROWD_FIGURES)
})

test('the same scene always gets the same crowd, and another scene gets another one', () => {
  assert.deepEqual(layout({ seed: 3 }), layout({ seed: 3 }))
  assert.notDeepEqual(layout({ seed: 3 }).figures, layout({ seed: 4 }).figures)
})

test('figures keep clear of the subject, the camera and the operator path', () => {
  const path = [
    { x: -6, z: 3 },
    { x: 6, z: 3 }
  ]
  for (const seed of [1, 2, 3]) {
    for (const figure of layout({ seed, path }).figures) {
      assert.ok(Math.hypot(figure.x - SUBJECT.x, figure.z - SUBJECT.z) >= 2.5, 'too close to the subject')
      assert.ok(Math.hypot(figure.x - CAMERA.x, figure.z - CAMERA.z) >= 1.5, 'too close to the camera')
      assert.ok(distanceToPolyline(figure, path) >= 1.2, 'on the operator path')
    }
  }
})

test('figures stay inside the set bounds', () => {
  const bounds = { minX: -4, maxX: 4, minZ: -4, maxZ: 4 }
  for (const figure of layout({ bounds }).figures) {
    assert.ok(figure.x >= bounds.minX && figure.x <= bounds.maxX)
    assert.ok(figure.z >= bounds.minZ && figure.z <= bounds.maxZ)
  }
})

test('no two crowd figures stand closer than a body width apart', () => {
  for (const seed of [1, 2, 3, 4]) {
    const figures = layout({ seed, crowd: 'busy' }).figures
    for (let index = 0; index < figures.length; index++) {
      for (let other = index + 1; other < figures.length; other++) {
        const gap = Math.hypot(figures[index].x - figures[other].x, figures[index].z - figures[other].z)
        assert.ok(gap >= 0.8, `figures ${index} and ${other} stand ${gap.toFixed(2)} m apart`)
      }
    }
  }
})

test('a floor with no room outside the clear zones gets no figures, and the search still ends', () => {
  const blocked = { minX: -1, maxX: 1, minZ: -1, maxZ: 1 }
  assert.equal(layout({ bounds: blocked, crowd: 'busy' }).figures.length, 0)
})

test('figures have a human height and all stand still', () => {
  for (const figure of layout({ crowd: 'busy' }).figures) {
    assert.ok(figure.heightM >= 1.55 && figure.heightM <= 1.9)
    assert.deepEqual(Object.keys(figure).sort(), ['heightM', 'x', 'z'])
  }
})

test('a figure keeps clear of every featured person', () => {
  const featured = layout({ featuredCount: 3 }).featured
  for (const seed of [1, 2, 3]) {
    for (const figure of layout({ seed, featuredCount: 3 }).figures) {
      for (const person of featured) {
        assert.ok(Math.hypot(figure.x - person.x, figure.z - person.z) >= 0.6, 'too close to a featured person')
      }
    }
  }
})

test('the candidates a scene draws do not depend on the camera, so a moved camera keeps the other figures', () => {
  const near = layout({ seed: 5, camera: { x: 0, z: 6 } }).figures
  const moved = layout({ seed: 5, camera: { x: 9, z: 6 } }).figures
  const kept = near.filter((figure) => moved.some((other) => other.x === figure.x && other.z === figure.z))
  assert.ok(kept.length >= near.length - 5, 'a moved camera reshuffled the crowd')
})

test('featured people stand behind the subject in the camera field, one to three of them', () => {
  const featured = layout({ featuredCount: 2 }).featured
  assert.deepEqual(
    featured.map((person) => person.id),
    ['featured-1', 'featured-2']
  )
  const view = { x: SUBJECT.x - CAMERA.x, z: SUBJECT.z - CAMERA.z }
  for (const person of featured) {
    assert.ok(person.z < SUBJECT.z, 'not behind the subject')
    const toPerson = { x: person.x - CAMERA.x, z: person.z - CAMERA.z }
    const cosine =
      (view.x * toPerson.x + view.z * toPerson.z) / (Math.hypot(view.x, view.z) * Math.hypot(toPerson.x, toPerson.z))
    assert.ok(Math.acos(cosine) <= (30 * Math.PI) / 180, 'outside the camera field')
  }
  assert.equal(layout({ featuredCount: 9 }).featured.length, MAX_FEATURED_PEOPLE)
  assert.deepEqual(layout({ featuredCount: 0 }).featured, [])
  assert.deepEqual(layout({ featuredCount: -2 }).featured, [])
})

test('a camera on the subject still lays out a crowd and featured people', () => {
  const result = layoutCrowd({
    seed: 9,
    crowd: 'few',
    subject: SUBJECT,
    camera: SUBJECT,
    bounds: ROOM,
    featuredCount: 1
  })
  assert.equal(result.figures.length, 12)
  assert.equal(result.featured.length, 1)
})

test('with the field of view, featured people spread across the frame at their depth', () => {
  const slope = Math.tan((12 * Math.PI) / 180)
  const featured = layout({ featuredCount: 3, frameSlope: slope }).featured
  assert.equal(featured.length, 3)
  const reach = Math.hypot(CAMERA.x - SUBJECT.x, CAMERA.z - SUBJECT.z)
  for (const person of featured) {
    const toPerson = { x: person.x - CAMERA.x, z: person.z - CAMERA.z }
    const depth = Math.hypot(toPerson.x, toPerson.z)
    const lateral = Math.abs(toPerson.x * (CAMERA.z - SUBJECT.z) - toPerson.z * (CAMERA.x - SUBJECT.x)) / reach
    assert.ok(lateral / depth <= slope, 'inside the frame at its depth')
  }
  assert.ok(featured[0].x < featured[1].x && featured[1].x < featured[2].x, 'spread left to right')
  assert.ok(Math.abs(featured[1].x) < 1e-6, 'the middle person stands on the line of sight')
})

test('no figure stands in the view between the lens and the subject, or in the near field of the lens', () => {
  const slope = Math.tan((30 * Math.PI) / 180)
  const forward = { x: SUBJECT.x - CAMERA.x, z: SUBJECT.z - CAMERA.z }
  const length = Math.hypot(forward.x, forward.z)
  for (const seed of [1, 2, 3, 4]) {
    for (const figure of layout({ seed, frameSlope: slope, crowd: 'busy' }).figures) {
      const offset = { x: figure.x - CAMERA.x, z: figure.z - CAMERA.z }
      const along = (offset.x * forward.x + offset.z * forward.z) / length
      const across = Math.abs(offset.x * -forward.z + offset.z * forward.x) / length
      const inView = along > 0 && along < Math.max(length, 3) && across <= along * slope + 0.3
      assert.ok(!inView, `a figure blocks the lens at ${along.toFixed(2)} m`)
    }
  }
})

test('nobody stands just past the subject in the frame or behind their head', () => {
  const slope = Math.tan((30 * Math.PI) / 180)
  const forward = { x: SUBJECT.x - CAMERA.x, z: SUBJECT.z - CAMERA.z }
  const length = Math.hypot(forward.x, forward.z)
  for (const seed of [1, 2, 3, 4]) {
    for (const figure of layout({ seed, frameSlope: slope, crowd: 'busy' }).figures) {
      const offset = { x: figure.x - CAMERA.x, z: figure.z - CAMERA.z }
      const along = (offset.x * forward.x + offset.z * forward.z) / length
      const across = Math.abs(offset.x * -forward.z + offset.z * forward.x) / length
      const inFrame = along > 0 && across <= along * slope + 0.3
      if (!inFrame) continue
      assert.ok(along - length >= 2.5, `a figure stands ${(along - length).toFixed(2)} m past the subject`)
      assert.ok(across >= 1.1, `a figure stands ${across.toFixed(2)} m from the line behind the head`)
    }
  }
})

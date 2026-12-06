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

const { studioPlan } = await loadTypeScriptModule('../src/components/script/studio/studio-plan.ts')

/** A camera three metres behind the person, looking forward at them, with a light to the left. */
function visualization(overrides = {}) {
  return {
    scene: { subjectPosition: { x: 0, y: 1.2, z: 0 }, subjectAdvance: 0 },
    camera: {
      position: { x: 0, y: 1.5, z: -3 },
      forward: { x: 0, y: 0, z: 1 },
      right: { x: 1, y: 0, z: 0 },
      up: { x: 0, y: 1, z: 0 },
      aimPoint: { x: 0, y: 1.2, z: 0 }
    },
    horizontalFov: 60,
    light: { position: { x: -2, y: 2, z: -1 }, key: 1, fill: 1, rim: 1 },
    ...overrides
  }
}

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} != ${expected}`)

test('forward is up on the plan: the camera is below the person and faces them', () => {
  const plan = studioPlan(visualization())
  close(plan.subject.y, 0)
  close(plan.camera.position.y, 3)
  close(plan.camera.angleDeg, -90)
})

test('the field of view spans the horizontal angle from the lens to the aim distance', () => {
  const plan = studioPlan(visualization())
  assert.deepEqual(plan.fieldOfView.apex, plan.camera.position)
  close(plan.fieldOfView.left.x, -plan.fieldOfView.right.x)
  close(plan.fieldOfView.left.y, plan.fieldOfView.right.y)
  close(plan.fieldOfView.left.y, 3 - 3 * Math.cos(Math.PI / 6))
})

test('the left edge of the field is on the left of the frame when the camera faces up the plan', () => {
  const plan = studioPlan(visualization())
  assert.ok(plan.fieldOfView.left.x < 0, 'left edge should be at negative x')
  assert.ok(plan.fieldOfView.right.x > 0, 'right edge should be at positive x')
})

test('the light is placed where the scene puts it', () => {
  assert.deepEqual(studioPlan(visualization()).light, { x: -2, y: 1 })
})

test('a subject that is still walking in stands short of its mark', () => {
  const plan = studioPlan(visualization({ scene: { subjectPosition: { x: 0, y: 1.2, z: 0 }, subjectAdvance: 0.5 } }))
  close(plan.subject.y, 0.5)
})

test('marks keep their order and the view box holds every point', () => {
  const marks = [
    { id: 'A', x: 0, z: -2 },
    { id: 'B', x: 1, z: -1 },
    { id: 'C', x: 3, z: 2 }
  ]
  const plan = studioPlan(visualization(), marks)
  assert.deepEqual(plan.marks.map((mark) => mark.id), ['A', 'B', 'C'])
  assert.equal(plan.marks[2].point.y, -2)
  const { x, y, width, height } = plan.viewBox
  const points = [plan.subject, plan.camera.position, plan.light, plan.fieldOfView.left, plan.fieldOfView.right, ...plan.marks.map((mark) => mark.point)]
  for (const point of points) {
    assert.ok(point.x >= x && point.x <= x + width, `x ${point.x} outside the view box`)
    assert.ok(point.y >= y && point.y <= y + height, `y ${point.y} outside the view box`)
  }
})

test('a still camera has no marks and a view box of at least the minimum size', () => {
  const plan = studioPlan(visualization())
  assert.deepEqual(plan.marks, [])
  assert.ok(plan.viewBox.width >= 2 + 1.6)
  assert.ok(plan.viewBox.height >= 2 + 1.6)
})

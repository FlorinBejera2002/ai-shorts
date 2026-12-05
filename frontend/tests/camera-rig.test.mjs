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

const { rigSupportOf, showsOperatorFigure } = await loadTypeScriptModule('../src/lib/camera-rig.ts')

test('only a tripod or a fixed stand, or a scene without a rig, is drawn on its own legs', () => {
  assert.equal(rigSupportOf(undefined), 'stand')
  assert.equal(rigSupportOf('tripod'), 'stand')
  assert.equal(rigSupportOf('fixed_stand'), 'stand')
})

test('every other rig gets its own hold, not a tripod', () => {
  assert.equal(rigSupportOf('handheld'), 'hand')
  assert.equal(rigSupportOf('gimbal'), 'gimbal')
  assert.equal(rigSupportOf('slider'), 'slider')
  assert.equal(rigSupportOf('selfie_stick'), 'selfie_stick')
  assert.equal(rigSupportOf('chest_mount'), 'chest_mount')
  assert.equal(rigSupportOf('car_mount'), 'car_mount')
})

test('a helper who holds the device by hand or on a gimbal gets an operator figure', () => {
  assert.equal(showsOperatorFigure('handheld', 'helper'), true)
  assert.equal(showsOperatorFigure('gimbal', 'two_helpers'), true)
})

test('no operator figure for a self-operated, unattended or mounted shot', () => {
  assert.equal(showsOperatorFigure('handheld', 'self'), false)
  assert.equal(showsOperatorFigure('handheld', 'none'), false)
  assert.equal(showsOperatorFigure('tripod', 'helper'), false)
  assert.equal(showsOperatorFigure('selfie_stick', 'helper'), false)
  assert.equal(showsOperatorFigure('chest_mount', 'helper'), false)
  assert.equal(showsOperatorFigure('car_mount', 'helper'), false)
  assert.equal(showsOperatorFigure(undefined, 'helper'), false)
})

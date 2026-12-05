import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'

const { outputText } = ts.transpileModule(
  readFileSync(new URL('../src/lib/take-metadata.ts', import.meta.url), 'utf8'),
  { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }
)
const { takeMetadataOf } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)

const shoot = {
  motion: { rig: 'gimbal', operator: { kind: 'helper', count: 1 } },
  subjects: { bystanders: 'incidental' }
}

test('a planned take records its place, light, crew, people, lens and rig', () => {
  const take = {
    scene: { shoot },
    planned: { location: { place: 'public_transport' }, timeOfDay: 'golden_evening' }
  }
  assert.deepEqual(takeMetadataOf(take, '0.5x'), {
    place: 'public_transport',
    time_of_day: 'golden_evening',
    operator: 'helper',
    bystanders: 'incidental',
    lens: '0.5x',
    rig: 'gimbal'
  })
})

test('a planned indoor take records its place and time of day too', () => {
  const take = {
    scene: { shoot },
    planned: { location: { place: 'studio' }, timeOfDay: 'indoor' }
  }
  assert.deepEqual(takeMetadataOf(take, '1x'), {
    place: 'studio',
    time_of_day: 'indoor',
    operator: 'helper',
    bystanders: 'incidental',
    lens: '1x',
    rig: 'gimbal'
  })
})

test('a legacy take without a plan keeps only the lens', () => {
  assert.deepEqual(takeMetadataOf({ scene: {} }, 'front'), { lens: 'front' })
})

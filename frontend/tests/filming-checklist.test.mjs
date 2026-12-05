import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'

const { outputText } = ts.transpileModule(
  readFileSync(new URL('../src/lib/filming-checklist.ts', import.meta.url), 'utf8'),
  { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }
)
const { GEAR_CHECKS, PLACE_CHECKS, filmingChecklist } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
)

const ids = (items) => items.map((item) => item.id)

test('a private shoot lists the basic gear and the scripts own suggestions once', () => {
  const items = filmingChecklist([
    { snapshot: { equipment_suggestions: ['Tripod', ' tripod ', ''], filming_tips: ['Face the window'] } },
    { snapshot: { equipment_suggestions: ['Lavalier mic', 7], filming_tips: ['face the window', 'Smile'] } }
  ])
  assert.deepEqual(ids(items), [
    ...GEAR_CHECKS,
    'gear:tripod',
    'gear:lavalier mic',
    'tips:face the window',
    'tips:smile'
  ])
  assert.equal(items.find((item) => item.id === 'gear:tripod').text, 'Tripod')
})

test('a public place adds its own checks between the gear and the tips', () => {
  const items = filmingChecklist([
    { snapshot: { setup: { place: 'private' }, filming_tips: ['Smile'] } },
    { snapshot: { setup: { place: 'public' } } }
  ])
  assert.deepEqual(ids(items), [...GEAR_CHECKS, ...PLACE_CHECKS, 'tips:smile'])
})

test('scripts saved before the checklist still give the basic gear', () => {
  assert.deepEqual(ids(filmingChecklist([{}, { snapshot: {} }])), [...GEAR_CHECKS])
})

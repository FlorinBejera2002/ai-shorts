import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'

// vm-realm arrays fail deepStrictEqual against this realm; compare plain copies.
const normalise = (exports) => Object.fromEntries(Object.entries(exports).map(([name, value]) => [name, typeof value === "function" ? (...args) => structuredClone(value(...args)) : value]))

function load(path) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8')
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  const exports = {}
  vm.runInNewContext(compiled, { exports })
  return normalise(exports)
}

const { moveItem, nearestCell, displayOrder, clampIndex } = load('../src/components/story/story-source-reorder.ts')

test('moveItem moves an item forward and backward without mutating the input', () => {
  const input = ['a', 'b', 'c', 'd']
  assert.deepEqual(moveItem(input, 0, 2), ['b', 'c', 'a', 'd'])
  assert.deepEqual(moveItem(input, 3, 0), ['d', 'a', 'b', 'c'])
  assert.deepEqual(input, ['a', 'b', 'c', 'd'])
})

test('moveItem clamps targets outside the list and ignores missing sources', () => {
  assert.deepEqual(moveItem(['a', 'b', 'c'], 0, 99), ['b', 'c', 'a'])
  assert.deepEqual(moveItem(['a', 'b', 'c'], 2, -4), ['c', 'a', 'b'])
  assert.deepEqual(moveItem(['a'], 5, 0), ['a'])
})

test('clampIndex keeps indexes inside an empty or non-empty list', () => {
  assert.equal(clampIndex(-1, 3), 0)
  assert.equal(clampIndex(7, 3), 2)
  assert.equal(clampIndex(4, 0), 0)
})

test('nearestCell finds the card under the pointer across rows and columns', () => {
  // Two rows of three cells, 100px apart.
  const centres = [0, 1, 2, 3, 4, 5].map((index) => ({ x: 50 + (index % 3) * 100, y: 50 + Math.floor(index / 3) * 100 }))
  assert.equal(nearestCell(centres, { x: 60, y: 40 }), 0)
  assert.equal(nearestCell(centres, { x: 240, y: 70 }), 2)
  assert.equal(nearestCell(centres, { x: 60, y: 140 }), 3)
  assert.equal(nearestCell(centres, { x: 900, y: 900 }), 5)
  assert.equal(nearestCell(centres, { x: -80, y: -80 }), 0)
})

test('displayOrder shows the order a drop would save', () => {
  assert.deepEqual(displayOrder(3, null), [0, 1, 2])
  assert.deepEqual(displayOrder(4, { index: 3, target: 1 }), [0, 3, 1, 2])
  assert.deepEqual(displayOrder(1, { index: 0, target: 0 }), [0])
})

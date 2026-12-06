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

const { adrItemsOf } = await loadTypeScriptModule('../src/lib/adr-list.ts')

const scene = (key, changes = {}) => ({ key, dialogue: 'Bună, ce faci?', capture: 'live_sync', noisy: true, ...changes })

test('a line recorded live in a noisy place is listed with its trimmed text', () => {
  const items = adrItemsOf([scene('s1', { dialogue: '  Bună, ce faci?  ' })])
  assert.deepEqual(items, [{ sceneKey: 's1', line: 'Bună, ce faci?' }])
})

test('a quiet place, a scene without speech and a voice-over add nothing', () => {
  assert.deepEqual(adrItemsOf([scene('q', { noisy: false })]), [])
  assert.deepEqual(adrItemsOf([scene('e', { dialogue: '   ' })]), [])
  assert.deepEqual(adrItemsOf([scene('v', { capture: 'voice_over' })]), [])
})

test('the order follows the script', () => {
  const items = adrItemsOf([scene('second', { dialogue: 'Doi' }), scene('quiet', { noisy: false }), scene('first', { dialogue: 'Unu' })])
  assert.deepEqual(items.map((item) => item.sceneKey), ['second', 'first'])
})

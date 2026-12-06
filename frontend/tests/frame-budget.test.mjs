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

const { FRAME_BUDGET, FULL_FRAME_BUDGET, recordFrame } = await loadTypeScriptModule('../src/lib/frame-budget.ts')

const SLOW_MS = 40
const FAST_MS = 10
const MIDDLE_MS = 25

/** Feeds draws of the same cost every 100 ms, from `from` through `through` (both included). */
function feed(budget, costMs, from, through) {
  let current = budget
  for (let at = from; at <= through; at += 100) current = recordFrame(current, { at, costMs })
  return current
}

test('the thresholds are 30 fps and 50 fps in milliseconds', () => {
  assert.ok(Math.abs(FRAME_BUDGET.slowCostMs - 1000 / 30) < 1e-9)
  assert.ok(Math.abs(FRAME_BUDGET.fastCostMs - 1000 / 50) < 1e-9)
})

test('slow draws for two seconds reduce the quality, but a shorter run does not', () => {
  assert.equal(feed(FULL_FRAME_BUDGET, SLOW_MS, 0, 1900).quality, 'full')
  assert.equal(feed(FULL_FRAME_BUDGET, SLOW_MS, 0, 2000).quality, 'reduced')
})

test('a fast draw ends a slow run, so the run must start again', () => {
  const interrupted = recordFrame(feed(FULL_FRAME_BUDGET, SLOW_MS, 0, 1500), { at: 1600, costMs: FAST_MS })
  assert.equal(interrupted.slowSince, undefined)
  assert.equal(feed(interrupted, SLOW_MS, 1700, 3600).quality, 'full')
  assert.equal(feed(interrupted, SLOW_MS, 1700, 3700).quality, 'reduced')
})

test('draws between 30 and 50 fps neither reduce nor restore', () => {
  assert.equal(feed(FULL_FRAME_BUDGET, MIDDLE_MS, 0, 10000).quality, 'full')
  const reduced = feed(FULL_FRAME_BUDGET, SLOW_MS, 0, 2000)
  assert.equal(feed(reduced, MIDDLE_MS, 2100, 12000).quality, 'reduced')
})

test('reduced quality is restored only after five seconds above 50 fps', () => {
  const reduced = feed(FULL_FRAME_BUDGET, SLOW_MS, 0, 2000)
  assert.equal(feed(reduced, FAST_MS, 2100, 6900).quality, 'reduced')
  assert.equal(feed(reduced, FAST_MS, 2100, 7100).quality, 'full')
})

test('a middle draw restarts the five-second restore window', () => {
  const reduced = feed(FULL_FRAME_BUDGET, SLOW_MS, 0, 2000)
  const interrupted = recordFrame(feed(reduced, FAST_MS, 2100, 5000), { at: 5100, costMs: MIDDLE_MS })
  assert.equal(interrupted.fastSince, undefined)
  assert.equal(feed(interrupted, FAST_MS, 5200, 9000).quality, 'reduced')
})

test('a single slow draw never reduces the quality', () => {
  assert.equal(recordFrame(FULL_FRAME_BUDGET, { at: 0, costMs: 500 }).quality, 'full')
})

test('recording a draw does not change the budget it was given', () => {
  const before = { quality: 'full' }
  recordFrame(before, { at: 0, costMs: SLOW_MS })
  assert.deepEqual(before, { quality: 'full' })
})

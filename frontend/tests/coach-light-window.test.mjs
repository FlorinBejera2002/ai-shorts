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

const { coachWindowTitle } = await loadTypeScriptModule('../src/lib/coach-light-window.ts')

const start = new Date('2026-06-01T16:40:00Z')
const end = new Date('2026-06-01T17:15:00Z')

test('a time of day without a sun window shows no title', () => {
  assert.deepEqual(coachWindowTitle({ status: 'not_needed' }, undefined), { status: 'none' })
})

test('a sun window the date does not have is reported as missing', () => {
  assert.deepEqual(coachWindowTitle({ status: 'missing' }, 'golden'), { status: 'missing' })
})

test('a sun window without a chosen date asks for the date', () => {
  assert.deepEqual(coachWindowTitle({ status: 'no_date' }, 'blue'), { status: 'no_date' })
})

test('a window carries its kind, its instants and whether the sun stays steady', () => {
  assert.deepEqual(
    coachWindowTitle({ status: 'fits', window: { start, end }, azimuthChangeDegrees: 9, steady: true }, 'golden'),
    { status: 'window', kind: 'golden', start, end, steady: true }
  )
  assert.equal(
    coachWindowTitle({ status: 'fits', window: { start, end }, azimuthChangeDegrees: 40, steady: false }, 'night').steady,
    false
  )
})

test('a light whose time of day has no window kind shows no title even with a window', () => {
  assert.deepEqual(
    coachWindowTitle({ status: 'fits', window: { start, end }, azimuthChangeDegrees: 0, steady: true }, undefined),
    { status: 'none' }
  )
})

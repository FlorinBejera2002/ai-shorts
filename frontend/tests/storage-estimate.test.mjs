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

const { DEFAULT_RECORDING_QUALITY, TAKES_PER_SCENE, dayNeedsOf, storageGigabytesFor } = await loadTypeScriptModule(
  '../src/lib/storage-estimate.ts'
)

test('one minute of 1080p30 at 15 Mbps is 0.1125 GB', () => {
  assert.equal(storageGigabytesFor(60, DEFAULT_RECORDING_QUALITY), 0.1125)
})

test('4K at 60 fps needs more storage than 1080p at 30 fps for the same footage', () => {
  const fourK60 = storageGigabytesFor(60, { resolution: '4k', frameRate: 60 })
  assert.ok(fourK60 > storageGigabytesFor(60, DEFAULT_RECORDING_QUALITY) * 6)
})

test('the day needs storage for every take of each shoot scene, rounded up to a tenth', () => {
  const needs = dayNeedsOf([
    { duration_seconds: 30, shoot: {} },
    { duration_seconds: 30, shoot: {} }
  ])
  assert.equal(TAKES_PER_SCENE, 3)
  assert.equal(needs.storageGigabytes, 0.4)
  assert.equal(needs.batteryMinutes, 5)
})

test('battery time is one and a half times the recording time, rounded up to minutes', () => {
  const needs = dayNeedsOf([{ duration_seconds: 20.5, shoot: {} }])
  assert.equal(needs.batteryMinutes, Math.ceil(((20.5 * TAKES_PER_SCENE) / 60) * 1.5))
})

test('legacy scenes without a shoot block add no storage or battery need', () => {
  assert.deepEqual(dayNeedsOf([{ duration_seconds: 30 }]), { storageGigabytes: 0, batteryMinutes: 0 })
})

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

const { checkTake, expectsSpeechOf, recordedTakeOf } = await loadTypeScriptModule('../src/lib/take-checks.ts')

const GOOD_FACTS = { durationS: 20, width: 1080, height: 1920, rotation: 0, silentRatio: 0, blackRatio: 0 }
const EXPECT = { durationS: 20, format: '9:16', expectsSpeech: true }

const statusOf = (result, id) => result.checks.find((check) => check.id === id)?.status

test('a take that matches its scene passes every check', () => {
  const result = checkTake(GOOD_FACTS, EXPECT)
  assert.deepEqual(result.checks, [
    { id: 'duration', status: 'ok' },
    { id: 'orientation', status: 'ok' },
    { id: 'resolution', status: 'ok' },
    { id: 'silence', status: 'ok' },
    { id: 'black_frames', status: 'ok' }
  ])
  assert.equal(result.retake, false)
})

test('a length more than a second off the plan fails, and within a second passes', () => {
  assert.equal(statusOf(checkTake({ ...GOOD_FACTS, durationS: 21.5 }, EXPECT), 'duration'), 'fail')
  assert.equal(statusOf(checkTake({ ...GOOD_FACTS, durationS: 21 }, EXPECT), 'duration'), 'ok')
  assert.equal(checkTake({ ...GOOD_FACTS, durationS: 22 }, EXPECT).retake, true)
})

test('a landscape take fails the 9:16 orientation, and a turned take passes it', () => {
  const landscape = { ...GOOD_FACTS, width: 1920, height: 1080 }
  assert.equal(statusOf(checkTake(landscape, EXPECT), 'orientation'), 'fail')
  assert.equal(statusOf(checkTake({ ...landscape, rotation: 90 }, EXPECT), 'orientation'), 'ok')
})

test('the orientation is measured against the chosen format', () => {
  const landscape = { ...GOOD_FACTS, width: 1920, height: 1080 }
  assert.equal(statusOf(checkTake(landscape, { ...EXPECT, format: '16:9' }), 'orientation'), 'ok')
})

test('an aspect ratio of the right orientation but the wrong shape only warns', () => {
  assert.equal(statusOf(checkTake({ ...GOOD_FACTS, width: 1080, height: 1350 }, EXPECT), 'orientation'), 'warn')
})

test('720p warns, below that fails, and full HD vertical passes', () => {
  assert.equal(statusOf(checkTake({ ...GOOD_FACTS, width: 720, height: 1280 }, EXPECT), 'resolution'), 'warn')
  assert.equal(statusOf(checkTake({ ...GOOD_FACTS, width: 480, height: 854 }, EXPECT), 'resolution'), 'fail')
  assert.equal(statusOf(checkTake({ ...GOOD_FACTS, width: 1080, height: 1920 }, EXPECT), 'resolution'), 'ok')
})

test('silence warns from half the take and fails from nine tenths, only for scenes with speech', () => {
  assert.equal(statusOf(checkTake({ ...GOOD_FACTS, silentRatio: 0.5 }, EXPECT), 'silence'), 'warn')
  assert.equal(statusOf(checkTake({ ...GOOD_FACTS, silentRatio: 0.9 }, EXPECT), 'silence'), 'fail')
  const voiceOver = checkTake({ ...GOOD_FACTS, silentRatio: 1 }, { ...EXPECT, expectsSpeech: false })
  assert.equal(voiceOver.checks.some((check) => check.id === 'silence'), false)
  assert.equal(voiceOver.retake, false)
})

test('black frames warn from 2 percent and fail from 10 percent', () => {
  assert.equal(statusOf(checkTake({ ...GOOD_FACTS, blackRatio: 0.02 }, EXPECT), 'black_frames'), 'warn')
  assert.equal(statusOf(checkTake({ ...GOOD_FACTS, blackRatio: 0.1 }, EXPECT), 'black_frames'), 'fail')
})

test('a take with a missing measurement fails rather than passing silently', () => {
  assert.equal(statusOf(checkTake({ ...GOOD_FACTS, durationS: Number.NaN }, EXPECT), 'duration'), 'fail')
  assert.equal(statusOf(checkTake({ ...GOOD_FACTS, width: 0, height: 0 }, EXPECT), 'orientation'), 'fail')
})

test('an audio track that cannot be measured is unchecked, not a pass, and does not force a retake', () => {
  const result = checkTake({ ...GOOD_FACTS, silentRatio: null }, EXPECT)
  assert.equal(statusOf(result, 'silence'), 'unchecked')
  assert.equal(result.retake, false)
})

test('only scenes that record speech live expect speech in the take', () => {
  assert.equal(expectsSpeechOf('live_sync', false), true)
  assert.equal(expectsSpeechOf('live_backup', false), true)
  assert.equal(expectsSpeechOf('voice_over', true), false)
  assert.equal(expectsSpeechOf(undefined, true), true)
  assert.equal(expectsSpeechOf(undefined, false), false)
})

test('a measured take is read with its frame as stored and its silence and black share', () => {
  assert.deepEqual(
    recordedTakeOf({ durationSeconds: 20, width: 1080, height: 1920, silentRatio: null, blackFrameRatio: 0.02 }),
    { durationS: 20, width: 1080, height: 1920, rotation: 0, silentRatio: null, blackRatio: 0.02 }
  )
})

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

const {
  AUDIO_MEASURE_SECONDS,
  MAX_FRAME_SAMPLES,
  SILENCE_RMS,
  blackFrameRatio,
  frameSampleTimes,
  isBlackFrame,
  meanLuma,
  rms,
  silenceWindowSize,
  silentShare
} = await loadTypeScriptModule('../src/lib/take-signal.ts')

const solidPixels = (red, green, blue, pixelCount) =>
  Uint8ClampedArray.from({ length: pixelCount * 4 }, (_, index) => [red, green, blue, 255][index % 4])

test('mean luma weights the colour channels like Rec. 601', () => {
  assert.equal(meanLuma(solidPixels(0, 0, 0, 4)), 0)
  assert.equal(Math.round(meanLuma(solidPixels(255, 255, 255, 4))), 255)
  assert.equal(Math.round(meanLuma(solidPixels(0, 255, 0, 4))), 150)
  assert.equal(meanLuma(new Uint8ClampedArray(0)), 0)
})

test('a frame at or below the black threshold is black, a brighter one is not', () => {
  assert.equal(isBlackFrame(0), true)
  assert.equal(isBlackFrame(16), true)
  assert.equal(isBlackFrame(16.5), false)
})

test('the black frame ratio is the share of black frames, and zero without frames', () => {
  assert.equal(blackFrameRatio([0, 0, 200, 200]), 0.5)
  assert.equal(blackFrameRatio([]), 0)
})

test('frames are sampled about once per second, in the middle of each second', () => {
  assert.deepEqual(frameSampleTimes(0), [])
  assert.deepEqual(frameSampleTimes(-1), [])
  assert.deepEqual(frameSampleTimes(0.5), [0.25])
  assert.deepEqual(frameSampleTimes(3), [0.5, 1.5, 2.5])
  const times = frameSampleTimes(3.2)
  assert.equal(times.length, 4)
  assert.ok(times.every((time) => time > 0 && time < 3.2))
})

test('long takes are capped at the maximum number of frame samples', () => {
  const times = frameSampleTimes(10_000)
  assert.equal(times.length, MAX_FRAME_SAMPLES)
  assert.ok(times.at(-1) < 10_000)
})

test('the RMS of a range uses only the samples inside it', () => {
  const samples = [1, -1, 0, 0]
  assert.equal(rms(samples), Math.sqrt(0.5))
  assert.equal(rms(samples, 2, 4), 0)
  assert.equal(rms(samples, 3, 3), 0)
})

test('silence is judged per window, and a quiet take is fully silent', () => {
  const sampleRate = 10
  const windowSize = silenceWindowSize(sampleRate)
  assert.equal(windowSize, 1)
  const loud = 0.5
  const samples = [loud, 0, loud, 0]
  assert.equal(silentShare(samples, windowSize), 0.5)
  assert.equal(silentShare(new Float32Array(40), windowSize), 1)
  assert.equal(silentShare(new Float32Array(0), windowSize), 0)
})

test('a partial last window still counts and is judged on its own samples', () => {
  const samples = [0.5, 0.5, 0.5, 0, 0]
  assert.equal(silentShare(samples, 2), 1 / 3)
})

test('the silence threshold is about -50 dBFS and the measured audio length is bounded', () => {
  assert.ok(SILENCE_RMS > 0.003 && SILENCE_RMS < 0.0032)
  assert.equal(silenceWindowSize(48_000), 4800)
  assert.equal(AUDIO_MEASURE_SECONDS, 120)
})


import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'

async function loadTypeScriptModule(relativePath) {
  const source = readFileSync(new URL(relativePath, import.meta.url), 'utf8')
  const transpiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    fileName: relativePath,
    reportDiagnostics: true
  })
  const errors = (transpiled.diagnostics ?? []).filter(
    (diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error
  )
  assert.deepEqual(errors, [], relativePath + ' should transpile cleanly')
  return import('data:text/javascript;base64,' + Buffer.from(transpiled.outputText).toString('base64'))
}

const { LIGHT_KIT_ITEMS, LIGHT_PRESETS, kelvinToRgb, shutterDenominator } = await loadTypeScriptModule(
  '../src/lib/light-presets.ts'
)
const snapshot = JSON.parse(readFileSync(new URL('./fixtures/light-presets.snapshot.json', import.meta.url), 'utf8'))
const SHOOT_LIGHT_SOURCES = [
  'kit',
  'window',
  'sun_direct',
  'sky_overcast',
  'sky_open_shade',
  'golden',
  'blue',
  'night_street',
  'night_practical',
  'mixed'
]

test('the light table matches its snapshot, so a planning value changes on purpose', () => {
  assert.deepEqual(LIGHT_PRESETS, snapshot)
})

test('every light source of a shoot has a preset, and every kit item is a known token', () => {
  assert.deepEqual(Object.keys(LIGHT_PRESETS).sort(), [...SHOOT_LIGHT_SOURCES].sort())
  for (const preset of Object.values(LIGHT_PRESETS)) {
    for (const item of preset.kit) assert.ok(LIGHT_KIT_ITEMS.includes(item), `${item} is a kit token`)
    assert.ok(preset.kelvin.min <= preset.kelvin.planning && preset.kelvin.planning <= preset.kelvin.max)
  }
})

test('planning Kelvin values follow plan 4.2', () => {
  assert.deepEqual([LIGHT_PRESETS.sun_direct.kelvin.min, LIGHT_PRESETS.sun_direct.kelvin.max], [5200, 5600])
  assert.deepEqual([LIGHT_PRESETS.golden.kelvin.min, LIGHT_PRESETS.golden.kelvin.max], [2500, 4000])
  assert.deepEqual([LIGHT_PRESETS.sky_overcast.kelvin.min, LIGHT_PRESETS.sky_overcast.kelvin.max], [6500, 7000])
  assert.deepEqual([LIGHT_PRESETS.sky_open_shade.kelvin.min, LIGHT_PRESETS.sky_open_shade.kelvin.max], [7000, 8000])
  assert.deepEqual([LIGHT_PRESETS.blue.kelvin.min, LIGHT_PRESETS.blue.kelvin.max], [7500, 10000])
})

test('golden light is exposed for the highlights by one third to two thirds of a stop', () => {
  assert.deepEqual(LIGHT_PRESETS.golden.highlightEv, { min: -2 / 3, max: -1 / 3 })
  assert.ok(LIGHT_PRESETS.golden.exposure.includes('protect_highlights'))
  assert.equal(LIGHT_PRESETS.sun_direct.highlightEv, null)
})

test('only night lights stay at 1x on the phone and carry the low light flag', () => {
  const oneXOnly = Object.entries(LIGHT_PRESETS)
    .filter(([, preset]) => preset.phoneLens === 'one_x_only')
    .map(([source]) => source)
  assert.deepEqual(oneXOnly.sort(), ['night_practical', 'night_street'])
  const lowLight = Object.entries(LIGHT_PRESETS)
    .filter(([, preset]) => preset.lowLight)
    .map(([source]) => source)
  assert.deepEqual(lowLight.sort(), ['blue', 'night_practical', 'night_street'])
})

test('night street light locks the exposure and uses a manual white balance', () => {
  assert.ok(LIGHT_PRESETS.night_street.exposure.includes('lock_exposure'))
  assert.equal(LIGHT_PRESETS.night_street.whiteBalance, 'manual')
})

test('the 180 degree shutter is 2 x fps', () => {
  assert.equal(shutterDenominator(25, 'none'), 50)
  assert.equal(shutterDenominator(30, 'none'), 60)
  assert.equal(shutterDenominator(24, 'none'), 48)
  assert.equal(shutterDenominator(60, 'none'), 120)
})

test('under 50 Hz artificial light the shutter snaps to a flicker-safe 1/50 or 1/100', () => {
  assert.equal(shutterDenominator(25, 'mains_50hz'), 50)
  assert.equal(shutterDenominator(30, 'mains_50hz'), 50)
  assert.equal(shutterDenominator(50, 'mains_50hz'), 100)
  assert.equal(shutterDenominator(60, 'mains_50hz'), 100)
})

test('Kelvin converts to RGB along the warm to cool scale', () => {
  assert.deepEqual(kelvinToRgb(6600), { r: 255, g: 255, b: 255 })
  const warm = kelvinToRgb(2700)
  const cool = kelvinToRgb(10000)
  assert.equal(warm.r, 255)
  assert.ok(warm.b < warm.g && warm.g < 255, 'a tungsten light is orange')
  assert.equal(cool.b, 255)
  assert.ok(cool.r < cool.b, 'a blue hour light is blue')
})

test('Kelvin outside 1000 to 40000 K is clamped to that range', () => {
  assert.deepEqual(kelvinToRgb(200), kelvinToRgb(1000))
  assert.deepEqual(kelvinToRgb(90000), kelvinToRgb(40000))
})

test('Kelvin channels stay within 0 to 255', () => {
  for (let kelvin = 1000; kelvin <= 40000; kelvin += 500) {
    for (const channel of Object.values(kelvinToRgb(kelvin))) {
      assert.ok(Number.isInteger(channel) && channel >= 0 && channel <= 255)
    }
  }
})

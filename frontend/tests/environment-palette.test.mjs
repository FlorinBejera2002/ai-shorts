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

const { ambientOverride, flatSkyOverride, NIGHT_SKY, NIGHT_FILL } = await loadTypeScriptModule(
  '../src/components/script/studio/environments/environment-palette.ts'
)

/** Blue must dominate, so a dark sky reads as night and a fill reads as cool light, not as a brown room. */
function isBlue(hex) {
  const [red, green, blue] = [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16))
  return blue > red && blue > green && blue - red >= 0x08
}

test('the night street has a dark blue sky, never black or warm', () => {
  assert.equal(flatSkyOverride('night_street', 'night_street', null, -20), NIGHT_SKY)
  assert.ok(isBlue(NIGHT_SKY), 'The night sky is dark blue')
})

test('the night street fills with cool moonlight instead of the warm lamp colour', () => {
  assert.equal(ambientOverride('night_street', 'night_street'), NIGHT_FILL)
  assert.ok(isBlue(NIGHT_FILL), 'The night fill is cool')
  assert.equal(ambientOverride('night_street', 'night_practical'), NIGHT_FILL)
})

test('golden light on open ground keeps a sky-blue fill', () => {
  const fill = ambientOverride('outdoor', 'golden')
  assert.notEqual(fill, null)
  assert.ok(isBlue(fill), 'The golden fill is sky blue')
  assert.equal(ambientOverride('outdoor', 'sun_direct'), null)
  assert.equal(ambientOverride('room', 'golden'), null)
})

test('sets without a palette override keep their own light colour', () => {
  assert.equal(ambientOverride('room', 'window'), null)
  assert.equal(ambientOverride('car_parked', 'window'), null)
  assert.equal(ambientOverride('public_interior', 'night_practical'), null)
})

test('outdoor skies follow the weather and the time of day', () => {
  assert.equal(flatSkyOverride('outdoor', 'sky_overcast', 'overcast', 40), '#c4c9cf')
  assert.equal(flatSkyOverride('outdoor', 'sun_direct', 'clear', 40), null)
  assert.equal(flatSkyOverride('outdoor', 'blue', 'clear', -2), '#3f5375')
  assert.equal(flatSkyOverride('outdoor', 'night_practical', 'clear', -20), NIGHT_SKY)
})

test('a room with a window keeps the sky model, so its open top shows daylight', () => {
  assert.equal(flatSkyOverride('room', 'window', 'clear', 40), null)
})

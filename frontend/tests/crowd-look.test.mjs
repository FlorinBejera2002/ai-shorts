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

const { CROWD_ROLE_TONES, CROWD_SHADE_RANGE, dealShade, dealTone, floorIndex, floorShare } = await loadTypeScriptModule('../src/lib/crowd-look.ts')

const HEX = /^#[0-9a-f]{6}$/i

test('every tinted role has valid hex tones', () => {
  for (const tones of Object.values(CROWD_ROLE_TONES)) {
    assert.ok(tones.length > 1)
    for (const tone of tones) assert.match(tone, HEX)
  }
})

test('neighbouring figures mostly differ in colour', () => {
  for (const role of ['top', 'bottom']) {
    let same = 0
    for (let index = 0; index < 60; index += 1) if (dealTone(role, index) === dealTone(role, index + 1)) same += 1
    assert.ok(same <= 8, role + ' repeats ' + same + ' times')
  }
})

test('every tone of a role is used across a long crowd', () => {
  for (const role of ['top', 'bottom', 'skin']) {
    const used = new Set(Array.from({ length: 240 }, (_, index) => dealTone(role, index)))
    assert.equal(used.size, CROWD_ROLE_TONES[role].length)
  }
})

test('figures are shaded within the range, deterministically', () => {
  for (let index = 0; index < 60; index += 1) {
    const shade = dealShade(index)
    assert.ok(shade >= CROWD_SHADE_RANGE.min && shade <= CROWD_SHADE_RANGE.max)
    assert.equal(shade, dealShade(index))
  }
  assert.ok(new Set(Array.from({ length: 60 }, (_, index) => dealShade(index).toFixed(3))).size > 40)
})

test('dealt tones are deterministic and drawn from the role palette', () => {
  for (const role of ['skin', 'hair', 'top', 'bottom', 'shoes']) {
    for (let index = 0; index < 60; index += 1) {
      assert.equal(dealTone(role, index), dealTone(role, index))
      assert.ok(CROWD_ROLE_TONES[role].includes(dealTone(role, index)))
    }
  }
})

test('floor shares are in [0, 1) and stable for a spot', () => {
  for (let step = -20; step <= 20; step += 1) {
    const share = floorShare(step * 0.37, step * -1.13)
    assert.ok(share >= 0 && share < 1)
    assert.equal(share, floorShare(step * 0.37, step * -1.13))
  }
})

test('a salt gives an independent share for the same spot', () => {
  let differing = 0
  for (let step = 0; step < 50; step += 1) {
    if (floorShare(step * 0.9, 1.7) !== floorShare(step * 0.9, 1.7, 2)) differing += 1
  }
  assert.ok(differing > 45)
})

test('floor indexes stay below the count and are zero without choices', () => {
  for (let step = 0; step < 200; step += 1) {
    const index = floorIndex(step * 0.61, step * 0.29, 7)
    assert.ok(index >= 0 && index < 7)
  }
  assert.equal(floorIndex(1, 2, 0), 0)
})

test('floor indexes use every look over a crowd', () => {
  const seen = new Set()
  for (let step = 0; step < 120; step += 1) seen.add(floorIndex(step * 0.73, -step * 0.41, 9))
  assert.equal(seen.size, 9)
})

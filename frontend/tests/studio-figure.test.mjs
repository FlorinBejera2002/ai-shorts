import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'

/** Loads a TypeScript module whose bare `three` imports resolve from the project's node_modules. */
async function loadThreeModule(relativePath) {
  const { outputText } = ts.transpileModule(readFileSync(new URL(relativePath, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
  })
  const resolved = outputText.replace(/(['"])(three(?:\/[^'"]*)?)\1/g, (_match, quote, specifier) => {
    return `${quote}${import.meta.resolve(specifier)}${quote}`
  })
  return import(`data:text/javascript;base64,${Buffer.from(resolved).toString('base64')}`)
}

const { createFigureGeometry } = await loadThreeModule('../src/components/script/studio/studio-figure.ts')

test('a standing figure has its feet on the floor and its head near 1.77 m', () => {
  const geometry = createFigureGeometry()
  geometry.computeBoundingBox()
  const { min, max } = geometry.boundingBox
  assert.ok(Math.abs(min.y) < 0.005, `feet at ${min.y} m, expected the floor`)
  assert.ok(max.y > 1.75 && max.y < 1.8, `head at ${max.y} m`)
  geometry.dispose()
})

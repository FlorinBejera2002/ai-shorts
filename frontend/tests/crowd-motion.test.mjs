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

const { stepLiftAt, STEP_LIFT_M } = await loadTypeScriptModule('../src/lib/crowd-motion.ts')

test('a subject does not bob while it stands, while the playhead is still, or without a walk', () => {
  assert.equal(stepLiftAt(0, true), 0, 'the playhead holds still')
  assert.equal(stepLiftAt(3, false), 0, 'a subject that does not walk stays on the floor')
  assert.equal(stepLiftAt(-1, true), 0)
})

test('a walking subject is lifted by its steps, never by more than one step height', () => {
  const lifts = Array.from({ length: 40 }, (_, index) => stepLiftAt(index * 0.05, true, 0.4))
  for (const lift of lifts) {
    assert.ok(lift >= 0 && lift <= STEP_LIFT_M + 1e-12)
  }
  assert.ok(Math.max(...lifts) > STEP_LIFT_M / 2, 'a walker does lift during a step')
})

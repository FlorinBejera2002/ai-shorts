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
  const errors = (transpiled.diagnostics ?? []).filter((item) => item.category === ts.DiagnosticCategory.Error)
  assert.deepEqual(errors, [], `${relativePath} should transpile cleanly`)
  return import(`data:text/javascript;base64,${Buffer.from(transpiled.outputText).toString('base64')}`)
}

const { activeStepIndex, motionStepLines, showsMove } = await loadTypeScriptModule(
  '../src/lib/motion-coach.ts'
)

const path = (steps, marks, durationS = 4) => ({ steps, marks, durationS, distanceM: 0, walkingSpeedMps: 0, ticks: [] })
const mark = (id, x, z) => ({ id, x, z })

test('a still preset holds its camera and every other preset shows a move', () => {
  assert.equal(showsMove('static_tripod'), false)
  assert.equal(showsMove('handheld_stand_drift'), false)
  assert.equal(showsMove('car_parked_passenger'), false)
  assert.equal(showsMove('subject_walk_fixed_camera'), true)
  assert.equal(showsMove('tripod_pan'), true)
  assert.equal(showsMove('helper_push_in'), true)
  assert.equal(showsMove('custom'), true)
})

test('a walk lists its legs with the distance between the marks and the time to reach them', () => {
  const lines = motionStepLines(
    path(
      [
        { kind: 'start', mark: 'A', seconds: 0 },
        { kind: 'walk', mark: 'B', seconds: 2 },
        { kind: 'walk', mark: 'C', seconds: 2 }
      ],
      [mark('A', 0, 0), mark('B', 0, 3), mark('C', 4, 3)]
    )
  )
  assert.deepEqual(
    lines.map(({ kind, mark: id, seconds, metres, startSeconds }) => ({ kind, mark: id, seconds, metres, startSeconds })),
    [
      { kind: 'start', mark: 'A', seconds: 0, metres: 0, startSeconds: 0 },
      { kind: 'walk', mark: 'B', seconds: 2, metres: 3, startSeconds: 0 },
      { kind: 'walk', mark: 'C', seconds: 2, metres: 4, startSeconds: 2 }
    ]
  )
})

test('a still camera is one hold step that walks nothing', () => {
  const lines = motionStepLines(path([{ kind: 'hold', mark: 'A', seconds: 5 }], [mark('A', 0, 0), mark('B', 0, 0), mark('C', 0, 0)], 5))
  assert.deepEqual(lines, [{ kind: 'hold', mark: 'A', seconds: 5, metres: 0, startSeconds: 0 }])
})

test('the playback is in the last step that has started', () => {
  const lines = [
    { kind: 'start', mark: 'A', seconds: 0, metres: 0, startSeconds: 0 },
    { kind: 'walk', mark: 'B', seconds: 2, metres: 1, startSeconds: 0 },
    { kind: 'walk', mark: 'C', seconds: 2, metres: 1, startSeconds: 2 }
  ]
  assert.equal(activeStepIndex(lines, 0), 0, 'the start stands on A until time moves on')
  assert.equal(activeStepIndex(lines, 1.9), 1)
  assert.equal(activeStepIndex(lines, 2), 2)
  assert.equal(activeStepIndex(lines, 9), 2)
  assert.equal(activeStepIndex([], 1), 0)
})

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'
import { libraryRecords } from './fixtures/scripts-workspace.mjs'

function moduleUrl(path, imports = {}) {
  let { outputText } = ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
  })
  for (const [name, url] of Object.entries(imports)) outputText = outputText.replaceAll(`'${name}'`, `'${url}'`)
  return `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
}
const {
  MAX_FILMING_SCRIPTS,
  filmingEditSettings,
  filmingHref,
  filmingPositions,
  filmingTakes,
  nextTake,
  parseFilmingScripts
} = await import(
  moduleUrl('../src/lib/filming-day.ts', {
    './filming-setup': moduleUrl('../src/lib/filming-setup.ts'),
    './scripts-workspace': moduleUrl('../src/lib/scripts-workspace.ts')
  })
)

function script(index, shots, setup) {
  const record = structuredClone(libraryRecords()[index])
  record.snapshot = {
    ...record.snapshot,
    setup,
    scenes: shots.map((shot, position) => ({
      scene_number: position + 1,
      editor_id: `s${index}-${position + 1}`,
      duration_seconds: 5,
      dialogue: '',
      shot
    }))
  }
  return record
}
const names = (positions) => positions.map((position) => position.takes.map((take) => take.sceneId))

test('scenes filmed from the same place are next to each other, across scripts', () => {
  const first = script(0, ['direct', 'overhead', 'direct'])
  const second = script(1, ['overhead', 'direct'])
  assert.deepEqual(names(filmingPositions([first, second])), [
    ['s0-1', 's0-3', 's1-2'],
    ['s0-2', 's1-1']
  ])
})

test('another format or lens is another camera position', () => {
  const vertical = script(0, ['direct'], { device: 'phone', format: '9:16', phoneLens: 'auto' })
  const landscape = script(1, ['direct'], { device: 'phone', format: '16:9', phoneLens: 'auto' })
  const sameLens = script(2, ['direct'], { device: 'phone', format: '9:16', phoneLens: '2x' })
  assert.deepEqual(names(filmingPositions([vertical, landscape, sameLens])), [
    ['s0-1', 's2-1'],
    ['s1-1']
  ])
})

test('a scene keeps its place in the script and its own address', () => {
  const takes = filmingTakes(script(0, ['direct', 'close']))
  assert.deepEqual(takes.map((take) => take.order), [0, 1])
  assert.equal(new Set(takes.map((take) => take.key)).size, 2)
})

test('scenes saved without ids are named by the number they were written with', () => {
  const record = script(0, ['direct', 'close'])
  for (const scene of record.snapshot.scenes) delete scene.editor_id
  assert.deepEqual(filmingTakes(record).map((take) => take.sceneId), ['scene-1', 'scene-2'])
})

test('filming continues after the current scene and returns for skipped ones', () => {
  const takes = filmingTakes(script(0, ['direct', 'close', 'hands']))
  const filmed = new Set([takes[2].key])
  const isFilmed = (take) => filmed.has(take.key)
  assert.equal(nextTake(takes, isFilmed), takes[0])
  assert.equal(nextTake(takes, isFilmed, takes[1].key), takes[0])
  filmed.add(takes[0].key)
  assert.equal(nextTake(takes, isFilmed, takes[1].key), undefined)
})

test('the edit starts with the settings of the script, within the editor limits', () => {
  const record = script(0, ['direct'], { device: 'phone', format: '16:9' })
  Object.assign(record, { language: 'ro', targetDurationSeconds: 180 })
  assert.deepEqual(filmingEditSettings(record), {
    clip_count: 1,
    preserve_order: true,
    aspect_ratio: '16:9',
    language: 'ro',
    target_seconds: 90
  })
  assert.equal(filmingEditSettings({ ...record, language: 'fr' }).language, 'auto')
})

test('the address keeps the chosen scripts and ignores anything else', () => {
  const ids = libraryRecords().map((record) => record.id)
  const { searchParams } = new URL(filmingHref(ids.slice(0, 2), 'x.scene-1'), 'https://app.test')
  assert.deepEqual(parseFilmingScripts(searchParams.get('scripts')), ids.slice(0, 2))
  assert.equal(searchParams.get('scene'), 'x.scene-1')
  assert.deepEqual(parseFilmingScripts(`${ids[0]},${ids[0]},../admin`), [ids[0]])
  assert.deepEqual(parseFilmingScripts(null), [])
  const many = Array.from({ length: 20 }, (_, index) => `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`)
  assert.equal(parseFilmingScripts(many.join(',')).length, MAX_FILMING_SCRIPTS)
})

test('the filming day is translated in every language', () => {
  const keys = (value, prefix = '') =>
    Object.entries(value).flatMap(([key, item]) =>
      typeof item === 'object' ? keys(item, `${prefix}${key}.`) : [`${prefix}${key}`]
    )
  const [english, ...others] = ['en', 'ro', 'es'].map((locale) =>
    keys(JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), 'utf8')).scriptGenerator.filmingDay)
  )
  for (const other of others) assert.deepEqual(other, english)
})

test('scenes filmed in different light are different camera positions', () => {
  const day = script(0, ['direct', 'direct', 'direct'])
  day.snapshot.scenes[0].shoot = { time_of_day: 'day', light: { source: 'window' } }
  day.snapshot.scenes[1].shoot = { time_of_day: 'golden_evening', light: { source: 'golden' } }
  day.snapshot.scenes[2].lighting = 'window_right'
  assert.deepEqual(names(filmingPositions([day])), [['s0-1'], ['s0-2'], ['s0-3']])
})

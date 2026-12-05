import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'

const { outputText } = ts.transpileModule(
  readFileSync(new URL('../src/lib/daylight-events.ts', import.meta.url), 'utf8'),
  { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }
)
const { daylightEvents } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)

const at = (time) => new Date(`2026-06-01T${time}:00Z`)
const window = (from, to) => ({ start: at(from), end: at(to) })

test('events are listed earliest first, windows keep their end', () => {
  const events = daylightEvents({
    sunrise: at('04:42'),
    sunset: at('19:05'),
    goldenMorning: null,
    goldenEvening: window('18:40', '19:15'),
    blueMorning: null,
    blueEvening: window('19:15', '19:35'),
    night: window('19:35', '04:10'),
    solarNoon: at('12:00')
  })
  assert.deepEqual(
    events.map(({ kind }) => kind),
    ['sunrise', 'golden', 'sunset', 'blue', 'night']
  )
  assert.equal(events[1].end.getTime(), at('19:15').getTime())
  assert.equal('end' in events[0], false)
})

test('a date without any light events gives an empty list', () => {
  assert.deepEqual(
    daylightEvents({ sunrise: null, sunset: null, solarNoon: at('12:00'), goldenMorning: null, goldenEvening: null, blueMorning: null, blueEvening: null, night: null }),
    []
  )
})

import type { MarkId, MotionPath, MotionStep } from './motion-path'
import type { PresetId } from './shoot'

/*
 * The step titles of a moving camera: each step with its time and distance, and the
 * step the playback is in. Only type imports come from other modules, so the tests
 * can load this file alone.
 */

/** Presets that hold the camera on its mark. Their shot is framed and shaken, not moved. */
const STILL_PRESETS: readonly PresetId[] = ['static_tripod', 'handheld_stand_drift', 'lens_zoom', 'car_parked_passenger']

/** A scene shows a move unless its preset holds the camera. A moving subject with a fixed camera is a move too. */
export function showsMove(preset: PresetId): boolean {
  return !STILL_PRESETS.includes(preset)
}

export type MotionStepLine = {
  kind: MotionStep['kind']
  mark: MarkId
  seconds: number
  /** Metres walked by this step, zero for a step that stands still. */
  metres: number
  /** When the step starts, on the scene's clock. */
  startSeconds: number
}

/** A walk's distance is the straight line between its two marks; standing steps walk nothing. */
function metresOf(step: MotionStep, path: MotionPath): number {
  if (step.kind !== 'walk') return 0
  const index = path.marks.findIndex((mark) => mark.id === step.mark)
  const from = path.marks[index - 1]
  const to = path.marks[index]
  return from && to ? Math.hypot(to.x - from.x, to.z - from.z) : 0
}

/** The steps of a path in order, each with the time it starts and the metres it covers. */
export function motionStepLines(path: MotionPath): MotionStepLine[] {
  let startSeconds = 0
  return path.steps.map((step) => {
    const line: MotionStepLine = {
      kind: step.kind,
      mark: step.mark,
      seconds: step.seconds,
      metres: metresOf(step, path),
      startSeconds
    }
    startSeconds += step.seconds
    return line
  })
}

/** A step has started once its start has passed; one that starts at zero waits until time has moved on. */
function hasStarted(line: MotionStepLine, seconds: number): boolean {
  return line.startSeconds > 0 ? line.startSeconds <= seconds : seconds > 0
}

/** The step playing at a time: the last later step that has started. The first step plays until then. */
export function activeStepIndex(lines: readonly MotionStepLine[], seconds: number): number {
  let active = 0
  lines.forEach((line, index) => {
    if (index > 0 && hasStarted(line, seconds)) active = index
  })
  return active
}

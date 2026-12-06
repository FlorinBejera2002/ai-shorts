import type { ShootKeyframe } from './shoot'

/*
 * The operator's path, read from a move's camera keyframes: where the camera
 * starts (A), where it is halfway (B) and where it ends (C), the steps between
 * them, the distance walked and the walking speed.
 *
 * Only type imports come from other modules, so the tests can load this file alone.
 */

export type MarkId = 'A' | 'B' | 'C'

export type MotionMark = { id: MarkId; x: number; z: number }

/**
 * One step of the coach. `start` stands on A, `walk` goes to B or C in `seconds`,
 * `hold` keeps the camera on its mark for `seconds`, and `cut` is the instant a
 * handoff is cut at B.
 */
export type MotionStep = {
  kind: 'start' | 'walk' | 'hold' | 'cut'
  mark: MarkId
  seconds: number
}

export type MotionTick = { t: number; x: number; z: number }

export type MotionPath = {
  marks: [MotionMark, MotionMark, MotionMark]
  steps: MotionStep[]
  durationS: number
  distanceM: number
  /** Metres a second, the walking speed of the operator. Zero for a still camera. */
  walkingSpeedMps: number
  /** A reference on the path every half second. */
  ticks: MotionTick[]
}

export type MotionPathOptions = {
  /** A handoff between two people: the move holds on A, is cut at B and holds on B. */
  cut?: boolean
}

/** A path under this many metres is a still camera. */
const STILL_DISTANCE_M = 0.01
const TICK_SECONDS = 0.5

function field(frame: ShootKeyframe, name: string): number {
  return frame[name] ?? 0
}

function cameraPoint(frame: ShootKeyframe) {
  return { x: field(frame, 'camera_x'), z: field(frame, 'camera_z') }
}

/** The keyframe nearest in time to a playback time, so a sparse or off-grid move is sampled where it is. */
function frameAt(frames: readonly ShootKeyframe[], seconds: number): ShootKeyframe {
  let nearest = frames[0] as ShootKeyframe
  for (const frame of frames) {
    if (Math.abs(field(frame, 't') - seconds) < Math.abs(field(nearest, 't') - seconds)) nearest = frame
  }
  return nearest
}

function distanceBetween(frames: readonly ShootKeyframe[]): number {
  let total = 0
  for (let index = 1; index < frames.length; index++) {
    const previous = cameraPoint(frames[index - 1] as ShootKeyframe)
    const current = cameraPoint(frames[index] as ShootKeyframe)
    total += Math.hypot(current.x - previous.x, current.z - previous.z)
  }
  return total
}

function ticksOf(frames: readonly ShootKeyframe[], durationS: number): MotionTick[] {
  const ticks: MotionTick[] = []
  for (let t = 0; t <= durationS + 1e-9; t += TICK_SECONDS) {
    const point = cameraPoint(frameAt(frames, t))
    ticks.push({ t: Math.round(t * 10) / 10, x: point.x, z: point.z })
  }
  return ticks
}

function stepsOf(durationS: number, middleS: number, still: boolean, cut: boolean): MotionStep[] {
  if (cut) {
    return [
      { kind: 'hold', mark: 'A', seconds: middleS },
      { kind: 'cut', mark: 'B', seconds: 0 },
      { kind: 'hold', mark: 'B', seconds: durationS - middleS }
    ]
  }
  if (still) return [{ kind: 'hold', mark: 'A', seconds: durationS }]
  return [
    { kind: 'start', mark: 'A', seconds: 0 },
    { kind: 'walk', mark: 'B', seconds: middleS },
    { kind: 'walk', mark: 'C', seconds: durationS - middleS }
  ]
}

/** The path of a move. Null when there are no keyframes to read it from. */
export function motionPathOf(
  keyframes: readonly ShootKeyframe[],
  { cut = false }: MotionPathOptions = {}
): MotionPath | null {
  if (keyframes.length === 0) return null
  const frames = [...keyframes].sort((first, second) => field(first, 't') - field(second, 't'))
  const durationS = field(frames[frames.length - 1] as ShootKeyframe, 't')
  const middleS = durationS / 2
  const start = cameraPoint(frames[0] as ShootKeyframe)
  const middle = cameraPoint(frameAt(frames, middleS))
  const end = cameraPoint(frames[frames.length - 1] as ShootKeyframe)
  const distanceM = distanceBetween(frames)
  const still = distanceM < STILL_DISTANCE_M
  return {
    marks: [
      { id: 'A', ...start },
      { id: 'B', ...middle },
      { id: 'C', ...end }
    ],
    steps: stepsOf(durationS, middleS, still, cut),
    durationS,
    distanceM,
    walkingSpeedMps: still || durationS === 0 ? 0 : distanceM / durationS,
    ticks: ticksOf(frames, durationS)
  }
}

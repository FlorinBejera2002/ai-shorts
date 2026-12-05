import type { ShootKeyframe } from './shoot'

/*
 * Checks each keyframe of a move against the recorded 9:16 frame. Keyframes use
 * the camera conventions of motion-presets.ts: yaw 0 looks down +z, pitch is
 * absolute, and the frame is pinhole-projected from the lens and sensor height.
 *
 * Only type imports come from other modules, so the tests can load this file alone.
 */

export type FrameSetup = {
  lensMm: number
  sensorHeightMm: number
  /** Width over height of the recorded frame, 9 / 16 for a phone video. */
  aspect: number
  /** Height of the top of the presenter's head, in metres. */
  headTopM: number
  /** Electronic stabilisation crops the frame, so the subject keeps a margin from its edges. */
  eis: boolean
}

export type FrameWarningKind = 'subject_off_centre' | 'head_out_of_band' | 'eis_margin' | 'rolling_shutter'

export type FrameWarning = {
  kind: FrameWarningKind
  /** The first keyframe, in seconds, where the problem shows. */
  t: number
}

/** The subject may drift this far from the middle of the frame, as a share of its width. */
const SUBJECT_TOLERANCE = 0.08
/** A phone pan faster than this skews the frame while the sensor reads out (rolling shutter). */
const ROLLING_SHUTTER_DEG_PER_S = 120
/** The top of the head sits in the top 15% of the frame. */
const HEAD_BAND_BOTTOM = 0.15
/** With stabilisation, the subject keeps this share of the frame clear of each edge. */
const EIS_MARGIN = 0.1

type Vector = { x: number; y: number; z: number }
type FramePoint = { x: number; y: number }

function field(frame: ShootKeyframe, name: string): number {
  return frame[name] ?? 0
}

function dot(left: Vector, right: Vector): number {
  return left.x * right.x + left.y * right.y + left.z * right.z
}

/** Where a point of the scene lands in the frame, 0 to 1 from the top left corner. */
function projectToFrame(point: Vector, frame: ShootKeyframe, setup: FrameSetup): FramePoint {
  const yaw = (field(frame, 'camera_yaw') * Math.PI) / 180
  const pitch = (field(frame, 'camera_pitch') * Math.PI) / 180
  const relative = {
    x: point.x - field(frame, 'camera_x'),
    y: point.y - field(frame, 'camera_height'),
    z: point.z - field(frame, 'camera_z')
  }
  const forward = { x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: Math.cos(yaw) * Math.cos(pitch) }
  const right = { x: Math.cos(yaw), y: 0, z: Math.sin(yaw) }
  const up = { x: Math.sin(pitch) * Math.sin(yaw), y: Math.cos(pitch), z: -Math.sin(pitch) * Math.cos(yaw) }
  const depth = dot(relative, forward)
  if (depth <= 0) return { x: Number.NaN, y: Number.NaN }
  const halfVertical = setup.sensorHeightMm / (2 * setup.lensMm)
  return {
    x: 0.5 + dot(relative, right) / (depth * 2 * halfVertical * setup.aspect),
    y: 0.5 - dot(relative, up) / (depth * 2 * halfVertical)
  }
}

/** The problems one keyframe has. NaN positions, behind the camera, fail every check. */
function keyframeProblems(frame: ShootKeyframe, setup: FrameSetup): FrameWarningKind[] {
  const subject = projectToFrame(
    { x: field(frame, 'subject_x'), y: setup.headTopM / 2, z: field(frame, 'subject_z') },
    frame,
    setup
  )
  const head = projectToFrame(
    { x: field(frame, 'subject_x'), y: setup.headTopM, z: field(frame, 'subject_z') },
    frame,
    setup
  )
  const problems: FrameWarningKind[] = []
  if (!(Math.abs(subject.x - 0.5) <= SUBJECT_TOLERANCE)) problems.push('subject_off_centre')
  if (!(head.y >= 0 && head.y <= HEAD_BAND_BOTTOM)) problems.push('head_out_of_band')
  if (setup.eis && !(subject.x >= EIS_MARGIN && subject.x <= 1 - EIS_MARGIN && head.y >= EIS_MARGIN)) {
    problems.push('eis_margin')
  }
  return problems
}

/** Each kind of problem once, at the first keyframe where it shows. An empty list means the move frames. */
export function checkFrame(keyframes: readonly ShootKeyframe[], setup: FrameSetup): FrameWarning[] {
  const firstSeen = new Map<FrameWarningKind, number>()
  for (const frame of keyframes) {
    for (const kind of keyframeProblems(frame, setup)) {
      if (!firstSeen.has(kind)) firstSeen.set(kind, field(frame, 't'))
    }
  }
  return [...firstSeen].map(([kind, t]) => ({ kind, t }))
}

/** The turn from one yaw to another in degrees, the short way round. */
function turnBetween(from: number, to: number): number {
  return ((((to - from) % 360) + 540) % 360) - 180
}

/**
 * The first keyframe where the camera turns faster than a phone can pan without rolling
 * shutter. The rate is read from each pair of consecutive keyframes, in time order.
 */
export function checkPanRate(keyframes: readonly ShootKeyframe[]): FrameWarning[] {
  for (let index = 1; index < keyframes.length; index++) {
    const previous = keyframes[index - 1] as ShootKeyframe
    const current = keyframes[index] as ShootKeyframe
    const seconds = field(current, 't') - field(previous, 't')
    if (seconds <= 0) continue
    const turn = Math.abs(turnBetween(field(previous, 'camera_yaw'), field(current, 'camera_yaw')))
    if (turn / seconds > ROLLING_SHUTTER_DEG_PER_S) return [{ kind: 'rolling_shutter', t: field(current, 't') }]
  }
  return []
}

import type { PresetId, Rig, ShootKeyframe, Side } from './shoot'

/*
 * Expands a shoot preset and its parameters into camera keyframes, sampled every
 * 0.1 s. Keyframes are absolute: the subject starts at the origin and the camera
 * starts 1.8 m in front of it, looking down +z. Yaw 0 looks down +z; a positive
 * yaw turns left. Pitch is absolute and positive looks up. The camera is framed on
 * the presenter's head, so the head sits in the top band of the 9:16 frame.
 *
 * Only type imports come from other modules, so the tests can load this file alone.
 */

export const KEYFRAME_STEP_SECONDS = 0.1

/** A phone's main camera at 35 mm equivalent, recording 9:16 with the long side vertical. */
export const MOTION_LENS_MM = 35
export const MOTION_SENSOR_HEIGHT_MM = 36
export const MOTION_FRAME_ASPECT = 9 / 16
/** The fields of view of the motion lens in degrees, for a frame of this width over height; the coach draws a moving shot through it. */
export function motionLens(aspect: number): { verticalFov: number; horizontalFov: number } {
  const halfHeight = MOTION_SENSOR_HEIGHT_MM / (2 * MOTION_LENS_MM)
  return { verticalFov: toDegrees(2 * Math.atan(halfHeight)), horizontalFov: toDegrees(2 * Math.atan(halfHeight * aspect)) }
}
/** The top of the drawn presenter's hair, in metres: Ana and Radu stand 1.83 m to the crown. */
export const HEAD_TOP_M = 1.8
/**
 * Where the head top lands in the frame, 0 being the top edge. The band is the top 15%;
 * the middle of it leaves room for shake. With stabilisation the frame crops 10% at the
 * top, so the head sits lower, at 12%, to stay in the cropped picture.
 */
export const HEAD_TARGET_Y = 0.075
export const HEAD_TARGET_EIS_Y = 0.12

export const DEFAULT_CAMERA_HEIGHT_M = 1.55
export const DEFAULT_CAMERA_DISTANCE_M = 1.8
const SELFIE_HEIGHT_M = 1.45
/** A hand-held selfie is an arm's length from the face; a selfie stick holds the phone further out, so head and shoulders fit. */
const SELFIE_ARM_M = 0.6
const SELFIE_STICK_M = 1
const CHEST_HEIGHT_M = 1.35
const BOB_METRES = 0.03
const BOB_HERTZ = 2

export type MotionExpansion = {
  presetId: PresetId
  rig: Rig
  side: Side
  distanceM: number
  angleDeg: number
  seconds: number
  /** Stable per scene, so the same scene always replays the same hand movement. */
  seed: string
  cameraHeight?: number
  cameraDistance?: number
  /** With stabilisation the head sits lower in the frame, clear of the crop. */
  eis?: boolean
  /** Keyframes of a custom move, already checked by the server. */
  customKeyframes?: ShootKeyframe[]
  /** Leaves out the rig's shake and the walking bob: the planned move, as the frame checks judge it. */
  steady?: boolean
}

/** Where the camera and subject stand at one moment, before framing. */
type Shot = {
  cameraX: number
  cameraY: number
  cameraZ: number
  subjectX: number
  subjectZ: number
  /** Extra turn on top of the aim (positive turns left). */
  pan: number
  /** Extra tilt on top of the framing (positive looks up). */
  tilt: number
}

type ShotInput = {
  /** How far a selfie's phone is held from the face. */
  selfieReach: number
  distance: number
  angle: number
  side: number
  cameraDistance: number
  cameraHeight: number
}

type PresetMotion = {
  /** Tracking presets keep the presenter centred and the head framed as they move. */
  tracking: boolean
  shot: (progress: number, input: ShotInput) => Partial<Shot>
}

/** Camera shake per rig, in metres and degrees. Tripods and car mounts are still. */
const SHAKE: Record<Rig, { metres: number; degrees: number }> = {
  tripod: { metres: 0, degrees: 0 },
  fixed_stand: { metres: 0, degrees: 0 },
  car_mount: { metres: 0, degrees: 0 },
  slider: { metres: 0, degrees: 0 },
  gimbal: { metres: 0.003, degrees: 0.2 },
  handheld: { metres: 0.015, degrees: 0.5 },
  selfie_stick: { metres: 0.015, degrees: 0.5 },
  chest_mount: { metres: 0.015, degrees: 0.5 }
}

/** Rigs carried by a walking operator, who bobs with each step. A selfie arm is held out and steady, so it does not bob. */
const BOBBING_RIGS: readonly Rig[] = ['handheld', 'chest_mount']
const WALKING_PRESETS: readonly PresetId[] = [
  'subject_walk_fixed_camera',
  'walk_selfie',
  'helper_follow_behind',
  'helper_lead',
  'chest_pov_walk'
]

/** Smooth start and finish, like the ease-in-out of a camera move. */
export function easeInOut(progress: number): number {
  const p = Math.min(1, Math.max(0, progress))
  return p < 0.5 ? 2 * p * p : 1 - ((-2 * p + 2) ** 2) / 2
}

/** Pitch that puts the top of the head at `targetY` in the frame, for a camera `cameraHeight` up and `distance` away. */
export function headFramingPitch(cameraHeight: number, distance: number, targetY = HEAD_TARGET_Y): number {
  const halfVertical = Math.atan(MOTION_SENSOR_HEIGHT_MM / (2 * MOTION_LENS_MM))
  const aboveAxis = Math.atan(2 * (0.5 - targetY) * Math.tan(halfVertical))
  const elevation = Math.atan2(HEAD_TOP_M - cameraHeight, distance)
  return toDegrees(elevation - aboveAxis)
}

/** Yaw that turns the camera to face a point on the floor plan. */
export function yawToward(cameraX: number, cameraZ: number, targetX: number, targetZ: number): number {
  return toDegrees(Math.atan2(cameraX - targetX, targetZ - cameraZ))
}

function toDegrees(radians: number): number {
  return (radians * 180) / Math.PI
}

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180
}

/** Seeded generator of values from -1 to 1, so a scene's shake is the same on every replay. */
function seededRandom(seed: string): () => number {
  let state = 2166136261
  for (const character of seed) {
    state = Math.imul(state ^ character.codePointAt(0)!, 16777619)
  }
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return (((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296) * 2 - 1
  }
}

const STILL: PresetMotion = { tracking: false, shot: () => ({}) }
/** Camera pushes (or pulls) from its distance along the presenter's line. */
const approach = (from: 'far' | 'near'): PresetMotion => ({
  tracking: true,
  shot: (progress, input) => ({
    cameraZ: -(input.cameraDistance + input.distance * (from === 'far' ? 1 - progress : progress))
  })
})

const PRESET_MOTIONS: Record<Exclude<PresetId, 'custom'>, PresetMotion> = {
  static_tripod: STILL,
  subject_walk_fixed_camera: {
    tracking: false,
    shot: (progress, input) => ({ subjectZ: input.distance * (1 - progress) })
  },
  walk_selfie: {
    tracking: true,
    shot: (progress, input) => {
      const subjectZ = input.distance * (1 - progress)
      return { subjectZ, cameraZ: subjectZ - input.selfieReach, cameraY: SELFIE_HEIGHT_M }
    }
  },
  handheld_stand_drift: STILL,
  helper_push_in: approach('far'),
  helper_pull_out: approach('near'),
  helper_side_track: {
    tracking: true,
    shot: (progress, input) => ({ cameraX: input.side * input.distance * progress })
  },
  helper_follow_behind: {
    tracking: true,
    shot: (progress, input) => {
      const subjectZ = input.distance * progress
      return { subjectZ, cameraZ: subjectZ - input.cameraDistance }
    }
  },
  helper_lead: {
    tracking: true,
    shot: (progress, input) => {
      const subjectZ = input.distance * (1 - progress)
      return { subjectZ, cameraZ: subjectZ - input.cameraDistance }
    }
  },
  helper_orbit: {
    tracking: true,
    shot: (progress, input) => {
      const angle = toRadians(input.angle * progress)
      return {
        cameraX: input.side * input.distance * Math.sin(angle),
        cameraZ: -input.distance * Math.cos(angle)
      }
    }
  },
  tripod_pan: { tracking: false, shot: (progress, input) => ({ pan: -input.side * input.angle * progress }) },
  tripod_tilt: { tracking: false, shot: (progress, input) => ({ tilt: input.side * input.angle * progress }) },
  // The lens is not part of a keyframe, so a zoom holds the frame here.
  lens_zoom: STILL,
  slider_dolly: approach('far'),
  chest_pov_walk: {
    tracking: true,
    shot: (progress, input) => ({
      cameraY: CHEST_HEIGHT_M,
      cameraZ: -(input.cameraDistance + input.distance * (1 - progress))
    })
  },
  // The handoff keeps one wide framing; the cut is marked on the path, not in the frame.
  handoff: { tracking: true, shot: () => ({}) },
  whip_pan: { tracking: false, shot: (progress, input) => ({ pan: -input.side * input.angle * progress }) },
  car_parked_passenger: STILL
}

function baseShot(input: ShotInput): Shot {
  return {
    cameraX: 0,
    cameraY: input.cameraHeight,
    cameraZ: -input.cameraDistance,
    subjectX: 0,
    subjectZ: 0,
    pan: 0,
    tilt: 0
  }
}

/** Sampling times from 0 to the end, every tenth of a second; the last one is the end itself. */
function sampleCount(seconds: number): number {
  return Math.max(1, Math.round(seconds / KEYFRAME_STEP_SECONDS))
}

/** What a keyframe needs besides its shot: how the camera is aimed, and its shake. */
type FrameContext = {
  tracking: boolean
  headTargetY: number
  startPitch: number
  noise: () => number
  shake: { metres: number; degrees: number }
  bobbing: boolean
}

function frameKeyframe(shot: Shot, time: number, context: FrameContext): ShootKeyframe {
  const { noise, shake } = context
  const distance = Math.hypot(shot.subjectX - shot.cameraX, shot.subjectZ - shot.cameraZ)
  const aimYaw = context.tracking ? yawToward(shot.cameraX, shot.cameraZ, shot.subjectX, shot.subjectZ) : 0
  const framedPitch = context.tracking ? headFramingPitch(shot.cameraY, distance, context.headTargetY) : context.startPitch
  const bob = context.bobbing ? BOB_METRES * Math.sin(2 * Math.PI * BOB_HERTZ * time) : 0
  return {
    t: roundTime(time),
    camera_x: shot.cameraX + noise() * shake.metres,
    camera_height: shot.cameraY + bob + noise() * shake.metres,
    camera_z: shot.cameraZ + noise() * shake.metres,
    camera_yaw: aimYaw + shot.pan + noise() * shake.degrees,
    camera_pitch: framedPitch + shot.tilt + noise() * shake.degrees,
    subject_x: shot.subjectX,
    subject_z: shot.subjectZ
  }
}

function roundTime(seconds: number): number {
  return Math.round(seconds * 10) / 10
}

function expandPreset(input: MotionExpansion): ShootKeyframe[] {
  const motion = PRESET_MOTIONS[input.presetId as Exclude<PresetId, 'custom'>]
  const shotInput: ShotInput = {
    selfieReach: input.rig === 'selfie_stick' ? SELFIE_STICK_M : SELFIE_ARM_M,
    distance: input.distanceM,
    angle: input.angleDeg,
    side: input.side === 'left' ? -1 : 1,
    cameraDistance: input.cameraDistance ?? DEFAULT_CAMERA_DISTANCE_M,
    cameraHeight: input.cameraHeight ?? DEFAULT_CAMERA_HEIGHT_M
  }
  const shotAt = (progress: number): Shot => ({ ...baseShot(shotInput), ...motion.shot(progress, shotInput) })
  // A camera that holds still while the presenter walks in is framed on the mark they stop at.
  const startShot = shotAt(input.presetId === 'subject_walk_fixed_camera' ? 1 : 0)
  const headTargetY = input.eis ? HEAD_TARGET_EIS_Y : HEAD_TARGET_Y
  const startPitch = headFramingPitch(
    startShot.cameraY,
    Math.hypot(startShot.subjectX - startShot.cameraX, startShot.subjectZ - startShot.cameraZ),
    headTargetY
  )
  const context: FrameContext = {
    tracking: motion.tracking,
    headTargetY,
    startPitch,
    noise: input.steady ? () => 0 : seededRandom(input.seed),
    shake: SHAKE[input.rig],
    bobbing: !input.steady && BOBBING_RIGS.includes(input.rig) && WALKING_PRESETS.includes(input.presetId)
  }
  const steps = sampleCount(input.seconds)
  return Array.from({ length: steps + 1 }, (_, index) => {
    const shot = shotAt(easeInOut(index / steps))
    return frameKeyframe(shot, index * KEYFRAME_STEP_SECONDS, context)
  })
}

/**
 * Keyframes for a motion. The camera's path is the same every time for the same
 * input; the rig's shake is drawn from a generator seeded by the scene.
 */
export function expandMotion(input: MotionExpansion): ShootKeyframe[] {
  if (input.presetId === 'custom') {
    return [...(input.customKeyframes ?? [])].sort((first, second) => first.t - second.t)
  }
  return expandPreset(input)
}

import { checkFrame, checkPanRate, type FrameWarning } from './frame-check'
import type { CameraPlacement } from './filming-setup'
import { motionPathOf, type MotionPath } from './motion-path'
import { motionStepLines, type MotionStepLine, showsMove } from './motion-coach'
import {
  DEFAULT_CAMERA_DISTANCE_M,
  expandMotion,
  HEAD_TOP_M,
  MOTION_FRAME_ASPECT,
  MOTION_LENS_MM,
  MOTION_SENSOR_HEIGHT_MM
} from './motion-presets'
import type { Shoot, ShootKeyframe, ShootMotion } from './shoot'

/*
 * The one plan of a scene's moving camera. The coach, the details panel and the
 * filming day all read it, so the path, the step titles and the frame warnings of a
 * scene are the same wherever they are shown.
 *
 * Only type imports come from other modules, so the tests can load this file alone.
 */

/** Where the camera stands at the start of a move: its height and its horizontal distance from the subject. */
export type MotionGeometry = { cameraHeight: number; cameraDistance: number }

export type SceneMotionInput = {
  shoot: Shoot | undefined
  /** The scene's length in seconds, on the scene's clock. */
  durationSeconds: number
  sceneNumber: number
  geometry: MotionGeometry
}

/** The move of a scene: its keyframes, path, step titles and frame checks. */
export type SceneMotion = {
  motion: ShootMotion
  /** False for a shot that is framed on its mark; it still shows its set-up and reason. */
  moves: boolean
  /** Camera and subject keyframes, relative to the subject's origin, on the scene's clock. */
  keyframes: ShootKeyframe[]
  path: MotionPath
  /** The path's steps with their times and distances, for the step titles. */
  steps: MotionStepLine[]
  warnings: FrameWarning[]
  /** Whether a person walks the rig with the camera. */
  walking: boolean
  seconds: number
  reason?: ShootMotion['reason']
}

/** Rigs that a person carries on foot; they bob with each step. */
const WALKING_RIGS: readonly string[] = ['handheld', 'chest_mount']

/**
 * The keyframes the frame is judged on: the planned move, without the hand's shake. A camera
 * that holds still while the presenter walks in is judged on the mark they stop at; on the
 * way in they are meant to be small and low in the frame.
 */
function framedKeyframes(preset: ShootMotion['preset'], planned: ShootKeyframe[]): ShootKeyframe[] {
  return preset === 'subject_walk_fixed_camera' ? planned.slice(-1) : planned
}

/** Stable per scene, so the same scene replays the same hand movement everywhere. */
function motionSeedOf(sceneNumber: number): string {
  return `scene-${sceneNumber}`
}

/** The geometry of a placed camera, as the motion expands it. */
export function motionGeometryOf(placement: CameraPlacement): MotionGeometry {
  const distance = placement.scene.camera_distance
  return {
    cameraHeight: placement.height,
    cameraDistance: typeof distance === 'number' ? distance : DEFAULT_CAMERA_DISTANCE_M
  }
}

/**
 * The plan of a scene's move. Null for a scene without a shoot block, and for a
 * tripod shot that holds its camera, which keep the view they have always had.
 */
export function sceneMotionOf({ shoot, durationSeconds, sceneNumber, geometry }: SceneMotionInput): SceneMotion | null {
  if (!shoot) return null
  const { motion } = shoot
  const moves = showsMove(motion.preset)
  if (!moves && !motion.reason) return null
  const eis = motion.stabilisation === 'eis'
  const expansion = {
    presetId: motion.preset,
    rig: motion.rig,
    side: motion.params.side,
    distanceM: motion.params.distance_m,
    angleDeg: motion.params.angle_deg,
    seconds: durationSeconds,
    seed: motionSeedOf(sceneNumber),
    cameraHeight: geometry.cameraHeight,
    cameraDistance: geometry.cameraDistance,
    eis,
    customKeyframes: motion.keyframes
  }
  const keyframes = expandMotion(expansion)
  const path = motionPathOf(keyframes, { cut: motion.preset === 'handoff' })
  if (!path) return null
  const warnings = moves
    ? [
        ...checkFrame(framedKeyframes(motion.preset, expandMotion({ ...expansion, steady: true })), {
          lensMm: MOTION_LENS_MM,
          sensorHeightMm: MOTION_SENSOR_HEIGHT_MM,
          aspect: MOTION_FRAME_ASPECT,
          headTopM: HEAD_TOP_M,
          eis
        }),
        ...checkPanRate(keyframes)
      ]
    : []
  return {
    motion,
    moves,
    keyframes,
    path,
    steps: motionStepLines(path),
    warnings,
    walking: WALKING_RIGS.includes(motion.rig),
    seconds: durationSeconds,
    reason: motion.reason
  }
}

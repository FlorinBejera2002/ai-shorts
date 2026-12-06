import type { CameraPose, CameraVisualization, Vec3 } from '@/lib/camera-visualization'
import type { MotionPath } from '@/lib/motion-path'
import type { ShootKeyframe } from '@/lib/shoot'

/*
 * Where the camera and the subject stand on a move at a playback time. Keyframes
 * are relative to the subject's origin (see motion-presets.ts); a posed
 * visualization puts them on the set so the renderer draws the move as it is.
 *
 * Only type imports come from other modules, so the tests can load this file alone.
 */

type Frame = Record<string, number>

/** Fields whose values are turns in degrees; they blend the short way round. */
const ANGLE_FIELDS: ReadonlySet<string> = new Set(['camera_yaw'])

function field(frame: Frame, name: string): number {
  return frame[name] ?? 0
}

/** The signed turn from one angle to another, in degrees, between -180 and 180. */
export function angleBetween(from: number, to: number): number {
  return ((((to - from) % 360) + 540) % 360) - 180
}

function blend(from: Frame, to: Frame, fraction: number): Frame {
  const frame: Frame = {}
  for (const name of Object.keys(from)) {
    const start = field(from, name)
    const end = field(to, name)
    frame[name] = ANGLE_FIELDS.has(name)
      ? start + angleBetween(start, end) * fraction
      : start + (end - start) * fraction
  }
  return frame
}

/** The keyframe at a playback time, blended between the two keyframes either side of it. */
export function keyframeAt(keyframes: readonly ShootKeyframe[], seconds: number): ShootKeyframe {
  const first = keyframes[0]
  const last = keyframes[keyframes.length - 1]
  if (!first || !last) return {}
  if (seconds <= field(first, 't')) return first
  if (seconds >= field(last, 't')) return last
  const upperIndex = keyframes.findIndex((frame) => field(frame, 't') >= seconds)
  const lower = keyframes[upperIndex - 1]!
  const upper = keyframes[upperIndex]!
  const span = field(upper, 't') - field(lower, 't')
  return blend(lower, upper, span === 0 ? 1 : (seconds - field(lower, 't')) / span)
}

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180
}

/** The camera's axes for a yaw and a pitch, in the scene's own frame: yaw 0 looks down +z. */
export function lookAxes(yawDegrees: number, pitchDegrees: number): Pick<CameraPose, 'forward' | 'right' | 'up'> {
  const yaw = toRadians(yawDegrees)
  const pitch = toRadians(pitchDegrees)
  return {
    forward: {
      x: -Math.sin(yaw) * Math.cos(pitch),
      y: Math.sin(pitch),
      z: Math.cos(yaw) * Math.cos(pitch)
    },
    right: { x: Math.cos(yaw), y: 0, z: Math.sin(yaw) },
    up: { x: Math.sin(pitch) * Math.sin(yaw), y: Math.cos(pitch), z: -Math.sin(pitch) * Math.cos(yaw) }
  }
}

function offset(point: Vec3, direction: Vec3, metres: number): Vec3 {
  return {
    x: point.x + direction.x * metres,
    y: point.y + direction.y * metres,
    z: point.z + direction.z * metres
  }
}

function distance(from: Vec3, to: Vec3): number {
  return Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z)
}

/**
 * The visualization at a playback time: the camera and the subject where the move
 * puts them, relative to the subject's position in `base`. The light stays as it is; the
 * lens is the one the move was framed for, when given, so the head sits where the move put it.
 */
export function posedVisualization(
  base: CameraVisualization,
  keyframes: readonly ShootKeyframe[],
  seconds: number,
  lens?: Pick<CameraVisualization, 'verticalFov' | 'horizontalFov'>
): CameraVisualization {
  const frame = keyframeAt(keyframes, seconds)
  const origin = base.scene.subjectPosition
  const subjectPosition: Vec3 = {
    x: origin.x + field(frame, 'subject_x'),
    y: origin.y,
    z: origin.z + field(frame, 'subject_z')
  }
  const position: Vec3 = {
    x: origin.x + field(frame, 'camera_x'),
    y: field(frame, 'camera_height'),
    z: origin.z + field(frame, 'camera_z')
  }
  const axes = lookAxes(field(frame, 'camera_yaw'), field(frame, 'camera_pitch'))
  const aimedAt = {
    x: subjectPosition.x + base.scene.aimOffset.x,
    y: subjectPosition.y + base.scene.aimOffset.y,
    z: subjectPosition.z + base.scene.aimOffset.z
  }
  return {
    ...base,
    ...(lens ?? {}),
    scene: { ...base.scene, subjectPosition, subjectAdvance: 0 },
    camera: {
      position,
      ...axes,
      aimPoint: offset(position, axes.forward, distance(position, aimedAt))
    }
  }
}

/** The path moved to where the subject stands; the path is read relative to that origin. */
export function placePath(path: MotionPath, origin: Vec3): MotionPath {
  const shift = (point: { x: number; z: number }) => ({ ...point, x: point.x + origin.x, z: point.z + origin.z })
  const [start, middle, end] = path.marks
  return {
    ...path,
    marks: [
      { ...start, ...shift(start) },
      { ...middle, ...shift(middle) },
      { ...end, ...shift(end) }
    ],
    ticks: path.ticks.map((tick) => ({ ...tick, ...shift(tick) }))
  }
}

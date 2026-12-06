import type { CameraVisualization, Vec3 } from '@/lib/camera-visualization'
import type { MarkId, MotionMark } from '@/lib/motion-path'

/*
 * The top-down plan drawn when WebGL is unavailable. It reads the same visualization
 * as the 3D studio, in the studio's metres. The plan's y axis is the studio's -z, so
 * forward is up on screen: the camera stands at the bottom and looks up at the person.
 *
 * Only type imports come from other modules, so the tests can load this file alone.
 */

export type PlanPoint = { x: number; y: number }

export type StudioPlan = {
  subject: PlanPoint
  camera: { position: PlanPoint; angleDeg: number }
  /** The recorded frame: from the lens to the two edges of the horizontal field of view. */
  fieldOfView: { apex: PlanPoint; left: PlanPoint; right: PlanPoint }
  light: PlanPoint
  /** The path's A, B and C marks, in order; empty for a still camera. */
  marks: { id: MarkId; point: PlanPoint }[]
  viewBox: { x: number; y: number; width: number; height: number }
}

/** Room around the furthest point, in metres. */
const PADDING_M = 0.8
/** A plan never zooms closer than this, so a single point still has a frame. */
const MIN_EXTENT_M = 2

export function studioPlan(
  visualization: CameraVisualization,
  marks: readonly MotionMark[] = []
): StudioPlan {
  const { scene, camera, horizontalFov, light } = visualization
  const subject = onPlan({ ...scene.subjectPosition, z: scene.subjectPosition.z - scene.subjectAdvance })
  const position = onPlan(camera.position)
  const aim = onPlan(camera.aimPoint)
  const heading = unit(onPlanDirection(camera.forward))
  const reach = Math.max(distance(position, aim), 1)
  const half = (horizontalFov * Math.PI) / 360
  const fieldOfView = {
    apex: position,
    left: add(position, scale(rotate(heading, -half), reach)),
    right: add(position, scale(rotate(heading, half), reach))
  }
  const planMarks = marks.map((mark) => ({ id: mark.id, point: onPlan(mark) }))
  const lightPoint = onPlan(light.position)
  const points = [
    subject,
    position,
    lightPoint,
    fieldOfView.left,
    fieldOfView.right,
    ...planMarks.map((mark) => mark.point)
  ]
  return {
    subject,
    camera: { position, angleDeg: (Math.atan2(heading.y, heading.x) * 180) / Math.PI },
    fieldOfView,
    light: lightPoint,
    marks: planMarks,
    viewBox: boundsOf(points)
  }
}

/** Plan coordinates: x to the right and y the studio's -z, so forward is up on screen. */
function onPlan(point: Pick<Vec3, 'x' | 'z'>): PlanPoint {
  return { x: point.x, y: -point.z }
}

function onPlanDirection(direction: Pick<Vec3, 'x' | 'z'>): PlanPoint {
  return { x: direction.x, y: -direction.z }
}

function rotate(point: PlanPoint, radians: number): PlanPoint {
  const cos = Math.cos(radians)
  const sin = Math.sin(radians)
  return { x: point.x * cos - point.y * sin, y: point.x * sin + point.y * cos }
}

function unit(point: PlanPoint): PlanPoint {
  const length = Math.hypot(point.x, point.y)
  return length === 0 ? { x: 0, y: 1 } : scale(point, 1 / length)
}

function scale(point: PlanPoint, factor: number): PlanPoint {
  return { x: point.x * factor, y: point.y * factor }
}

function add(a: PlanPoint, b: PlanPoint): PlanPoint {
  return { x: a.x + b.x, y: a.y + b.y }
}

function distance(a: PlanPoint, b: PlanPoint) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

/** The smallest box with room around every point, at least MIN_EXTENT_M each way. */
function boundsOf(points: PlanPoint[]) {
  const xs = points.map((point) => point.x)
  const ys = points.map((point) => point.y)
  const minX = Math.min(...xs)
  const minY = Math.min(...ys)
  const width = Math.max(Math.max(...xs) - minX, MIN_EXTENT_M) + PADDING_M * 2
  const height = Math.max(Math.max(...ys) - minY, MIN_EXTENT_M) + PADDING_M * 2
  const centreX = (Math.max(...xs) + minX) / 2
  const centreY = (Math.max(...ys) + minY) / 2
  return { x: centreX - width / 2, y: centreY - height / 2, width, height }
}

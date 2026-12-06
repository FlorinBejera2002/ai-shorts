import type { Crowd } from './shoot'

/** A point on the set floor, in metres. */
export type FloorPoint = { x: number; z: number }

/** The rectangle the set's floor covers, in metres. */
export type SetBounds = { minX: number; maxX: number; minZ: number; maxZ: number }

export type CrowdLayoutInput = {
  /** The scene number. The same scene always gets the same crowd. */
  seed: number
  crowd: Crowd
  subject: FloorPoint
  camera: FloorPoint
  /** The operator's path, in order. Figures keep clear of it. */
  path?: readonly FloorPoint[]
  bounds: SetBounds
  /** Featured people the shoot block declares. Clamped to 0 to MAX_FEATURED_PEOPLE. */
  featuredCount: number
  /**
   * Tangent of half the camera's horizontal field of view. With it, featured people
   * spread across the frame at their depth instead of at a fixed spacing.
   */
  frameSlope?: number
}

/** A neutral figure of the crowd. Crowd members stand still; only the presenter walks. */
export type CrowdFigure = FloorPoint & {
  heightM: number
}

/** A featured person, placed in the camera's field behind the subject. */
export type FeaturedFigure = FloorPoint & { id: string }

export type CrowdLayout = {
  figures: CrowdFigure[]
  featured: FeaturedFigure[]
}

/** Figures per crowd level. MAX_CROWD_FIGURES caps every count. */
export const CROWD_FIGURE_COUNT: Record<Crowd, number> = { none: 0, few: 12, busy: 24 }
export const MAX_CROWD_FIGURES = 60
export const MAX_FEATURED_PEOPLE = 3

/** Nobody stands within this of the subject, so no head or shoulder shows beside theirs from any side. */
const SUBJECT_CLEARANCE_M = 2.5
/** No figure stands this close to the lens, whichever way it faces. */
const CAMERA_CLEARANCE_M = 2
/** Inside the camera's field, nothing stands nearer than this, even past the subject's distance. */
const NEAR_FIELD_M = 3
/** Inside the camera's field, the ground this far past the subject stays clear, so nobody stands at their shoulder. */
const BEHIND_SUBJECT_M = 2.5
/** Further back, this far either side of the line of sight stays clear, so nobody stands behind the head. */
const BEHIND_HEAD_M = 1.1
/** Half the width of a figure, so a figure at the edge of the field still blocks no part of the view. */
const FIGURE_RADIUS_M = 0.3
/** Crowd figures keep this far apart, about a shoulder and a half, so no two stand inside one another. */
const FIGURE_SPACING_M = 0.8
/** Used when the field of view is not known: about a 60 degree frame. */
const DEFAULT_FRAME_SLOPE = 0.58
const PATH_CLEARANCE_M = 1.2
/** A crowd figure stands clear of a featured silhouette by about one body width. */
const FEATURED_CLEARANCE_M = 0.6
const ATTEMPTS_PER_FIGURE = 20
const HEIGHT_RANGE_M = [1.6, 1.85] as const
/** How far behind the subject a featured person stands, seen from the camera. */
const FEATURED_DEPTH_M = 2.5
const FEATURED_SPACING_M = 1.2
/** Share of the frame's half width that featured people spread over, so they keep inside the edges. */
const FRAME_SHARE = 0.7

/** A small seeded generator (mulberry32), so a layout depends only on its seed. */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function between(random: () => number, [min, max]: readonly [number, number]): number {
  return min + (max - min) * random()
}

function distance(a: FloorPoint, b: FloorPoint): number {
  return Math.hypot(a.x - b.x, a.z - b.z)
}

/** The unit direction from the camera to the subject. A camera on the subject looks along +z. */
function lineOfSight(camera: FloorPoint, subject: FloorPoint): FloorPoint {
  const length = distance(subject, camera)
  if (length === 0) return { x: 0, z: 1 }
  return { x: (subject.x - camera.x) / length, z: (subject.z - camera.z) / length }
}

/** The distance from a point to the segment between two floor points. */
function distanceToSegment(point: FloorPoint, start: FloorPoint, end: FloorPoint): number {
  const dx = end.x - start.x
  const dz = end.z - start.z
  const lengthSquared = dx * dx + dz * dz
  if (lengthSquared === 0) return distance(point, start)
  const t = Math.min(1, Math.max(0, ((point.x - start.x) * dx + (point.z - start.z) * dz) / lengthSquared))
  return distance(point, { x: start.x + t * dx, z: start.z + t * dz })
}

function distanceToPath(point: FloorPoint, path: readonly FloorPoint[]): number {
  if (path.length === 0) return Number.POSITIVE_INFINITY
  if (path.length === 1) return distance(point, path[0])
  let nearest = Number.POSITIVE_INFINITY
  for (let index = 1; index < path.length; index++) {
    nearest = Math.min(nearest, distanceToSegment(point, path[index - 1], path[index]))
  }
  return nearest
}

/**
 * Whether a point stands in the camera's view between the lens and the subject, in its
 * near field, just past the subject or behind their head, where it would block or
 * clutter the shot.
 */
function blocksView(input: CrowdLayoutInput, point: FloorPoint): boolean {
  const { subject, camera, frameSlope = DEFAULT_FRAME_SLOPE } = input
  const forward = lineOfSight(camera, subject)
  const offset = { x: point.x - camera.x, z: point.z - camera.z }
  const along = offset.x * forward.x + offset.z * forward.z
  const across = Math.abs(offset.x * -forward.z + offset.z * forward.x)
  const toSubject = distance(subject, camera)
  const inFrame = along > 0 && across <= along * frameSlope + FIGURE_RADIUS_M
  if (!inFrame) return false
  return along < Math.max(toSubject, NEAR_FIELD_M) || along - toSubject < BEHIND_SUBJECT_M || across < BEHIND_HEAD_M
}

/**
 * A point may hold a figure when it is clear of the subject, the lens, the operator's
 * path, the featured people and the camera's view.
 */
function isOutsideClearZones(
  input: CrowdLayoutInput,
  featured: readonly FeaturedFigure[],
  point: FloorPoint
): boolean {
  const { subject, camera, path = [] } = input
  return (
    distance(point, subject) >= SUBJECT_CLEARANCE_M &&
    distance(point, camera) >= CAMERA_CLEARANCE_M &&
    distanceToPath(point, path) >= PATH_CLEARANCE_M &&
    featured.every((person) => distance(point, person) >= FEATURED_CLEARANCE_M) &&
    !blocksView(input, point)
  )
}

function pointInBounds(random: () => number, bounds: SetBounds): FloorPoint {
  return {
    x: bounds.minX + (bounds.maxX - bounds.minX) * random(),
    z: bounds.minZ + (bounds.maxZ - bounds.minZ) * random()
  }
}

function clampToBounds(point: FloorPoint, bounds: SetBounds): FloorPoint {
  return {
    x: Math.min(bounds.maxX, Math.max(bounds.minX, point.x)),
    z: Math.min(bounds.maxZ, Math.max(bounds.minZ, point.z))
  }
}

type CrowdCandidate = { point: FloorPoint; heightM: number }

/**
 * Every candidate draws the same numbers whether it is kept or not, so a rejected
 * candidate never shifts the figures that come after it. Moving the camera changes
 * which candidates are kept, but not the candidates themselves.
 */
function crowdCandidates(input: CrowdLayoutInput, random: () => number, target: number): CrowdCandidate[] {
  return Array.from({ length: target * ATTEMPTS_PER_FIGURE }, () => ({
    point: pointInBounds(random, input.bounds),
    heightM: between(random, HEIGHT_RANGE_M)
  }))
}

/**
 * Keeps the first candidates that stand clear of the zones and of every figure already kept,
 * so no two figures stand inside each other.
 */
function crowdFigures(input: CrowdLayoutInput, featured: readonly FeaturedFigure[], random: () => number): CrowdFigure[] {
  const target = Math.min(MAX_CROWD_FIGURES, CROWD_FIGURE_COUNT[input.crowd])
  const figures: CrowdFigure[] = []
  for (const { point, heightM } of crowdCandidates(input, random, target)) {
    if (figures.length === target) break
    if (!isOutsideClearZones(input, featured, point)) continue
    if (figures.some((figure) => distance(figure, point) < FIGURE_SPACING_M)) continue
    figures.push({ ...point, heightM })
  }
  return figures
}

/**
 * Sideways offset of a featured person from the line of sight. With the field of view
 * known, the people spread across the frame at their depth; without it they stand
 * side by side at a fixed spacing.
 */
function featuredLateral(
  index: number,
  count: number,
  { subject, camera, frameSlope }: CrowdLayoutInput
): number {
  if (frameSlope === undefined) return (index - (count - 1) / 2) * FEATURED_SPACING_M
  if (count === 1) return 0
  const reach = distance(camera, subject) + FEATURED_DEPTH_M
  const halfWidth = reach * frameSlope * FRAME_SHARE
  return -halfWidth + (2 * halfWidth * index) / (count - 1)
}

/**
 * Featured people stand behind the subject, on the camera's line of sight, spread so
 * each one is in the camera's field.
 */
function featuredFigures(input: CrowdLayoutInput): FeaturedFigure[] {
  const { subject, camera, bounds, featuredCount } = input
  const count = Math.min(MAX_FEATURED_PEOPLE, Math.max(0, Math.trunc(featuredCount)))
  if (count === 0) return []
  const forward = lineOfSight(camera, subject)
  const right = { x: -forward.z, z: forward.x }
  return Array.from({ length: count }, (_, index) => {
    const lateral = featuredLateral(index, count, input)
    const behind = {
      x: subject.x + forward.x * FEATURED_DEPTH_M + right.x * lateral,
      z: subject.z + forward.z * FEATURED_DEPTH_M + right.z * lateral
    }
    return { id: `featured-${index + 1}`, ...clampToBounds(behind, bounds) }
  })
}

/**
 * The crowd of one scene and its featured people. Figures are placed by a generator
 * seeded with the scene number, so the same plan always draws the same set. Fewer
 * figures are returned when the floor has no room left outside the clear zones.
 */
export function layoutCrowd(input: CrowdLayoutInput): CrowdLayout {
  const featured = featuredFigures(input)
  const random = seededRandom(input.seed)
  return {
    figures: crowdFigures(input, featured, random),
    featured
  }
}

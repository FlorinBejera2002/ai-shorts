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
export const CROWD_FIGURE_COUNT: Record<Crowd, number> = { none: 0, few: 12, busy: 35 }
export const MAX_CROWD_FIGURES = 60
export const MAX_FEATURED_PEOPLE = 3

const SUBJECT_CLEARANCE_M = 1.5
const CAMERA_CLEARANCE_M = 1.5
const PATH_CLEARANCE_M = 1.2
/** A crowd figure stands clear of a featured silhouette by about one body width. */
const FEATURED_CLEARANCE_M = 0.6
const ATTEMPTS_PER_FIGURE = 20
const HEIGHT_RANGE_M = [1.55, 1.9] as const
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

/** A point may hold a figure when it is clear of the subject, the camera, the operator's path and the featured people. */
function isOutsideClearZones(
  { subject, camera, path = [] }: CrowdLayoutInput,
  featured: readonly FeaturedFigure[],
  point: FloorPoint
): boolean {
  return (
    distance(point, subject) >= SUBJECT_CLEARANCE_M &&
    distance(point, camera) >= CAMERA_CLEARANCE_M &&
    distanceToPath(point, path) >= PATH_CLEARANCE_M &&
    featured.every((person) => distance(point, person) >= FEATURED_CLEARANCE_M)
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

function crowdFigures(input: CrowdLayoutInput, featured: readonly FeaturedFigure[], random: () => number): CrowdFigure[] {
  const target = Math.min(MAX_CROWD_FIGURES, CROWD_FIGURE_COUNT[input.crowd])
  return crowdCandidates(input, random, target)
    .filter(({ point }) => isOutsideClearZones(input, featured, point))
    .slice(0, target)
    .map(({ point, heightM }) => ({ ...point, heightM }))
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

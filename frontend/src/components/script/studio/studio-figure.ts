import { BufferGeometry, CapsuleGeometry, CylinderGeometry, SphereGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/*
 * A neutral standing figure, built as one geometry for every person of the set: the
 * crowd, the operator, the second presenter and the featured silhouettes. It has no
 * face and no clothes; a head, a slim torso, two arms and two legs read as a person.
 */

/** The height the figure is built at, in metres. Other heights scale the whole figure. */
const FIGURE_REFERENCE_HEIGHT_M = 1.75

const RADIAL_SEGMENTS = 12
const CAP_SEGMENTS = 5
const SPHERE = { width: 10, height: 5 }
const HEAD = { width: 16, height: 12 }
/** A leg capsule is this thick; its rounded feet and hips add the radius to each end. */
const LEG_RADIUS_M = 0.075
/** Legs run from the floor to the hip, which the torso starts from. A capsule's length excludes its rounded ends. */
const LEG_TOP_M = 0.855
const LEG_LENGTH_M = LEG_TOP_M - 2 * LEG_RADIUS_M

/**
 * One merged geometry of a standing figure, feet on the origin and facing +z. Each
 * part is written at reference height; the caller scales it to the figure's height.
 */
export function createFigureGeometry(): BufferGeometry {
  const legCentreY = LEG_TOP_M / 2
  const parts = [
    // Legs: two capsules from the floor to the hips, slightly apart.
    placed(new CapsuleGeometry(LEG_RADIUS_M, LEG_LENGTH_M, CAP_SEGMENTS, RADIAL_SEGMENTS), [-0.09, legCentreY, 0]),
    placed(new CapsuleGeometry(LEG_RADIUS_M, LEG_LENGTH_M, CAP_SEGMENTS, RADIAL_SEGMENTS), [0.09, legCentreY, 0]),
    // Torso: a slim tapered trunk, wider at the shoulders than at the waist.
    placed(scaled(new CylinderGeometry(0.165, 0.12, 0.6, RADIAL_SEGMENTS), 1.1, 1, 0.68), [0, 1.15, 0]),
    // Shoulders blend the arms into the trunk.
    placed(new SphereGeometry(0.085, SPHERE.width, SPHERE.height), [-0.17, 1.4, 0]),
    placed(new SphereGeometry(0.085, SPHERE.width, SPHERE.height), [0.17, 1.4, 0]),
    // Arms hang beside the trunk.
    placed(new CapsuleGeometry(0.04, 0.42, CAP_SEGMENTS, 8), [-0.2, 1.17, 0]),
    placed(new CapsuleGeometry(0.04, 0.42, CAP_SEGMENTS, 8), [0.2, 1.17, 0]),
    // Neck and head: an oval without features.
    placed(new CylinderGeometry(0.05, 0.055, 0.1, RADIAL_SEGMENTS), [0, 1.5, 0]),
    placed(scaled(new SphereGeometry(0.1, HEAD.width, HEAD.height), 0.92, 1.12, 0.95), [0, 1.66, 0])
  ]
  const merged = mergeGeometries(parts)
  parts.forEach((part) => part.dispose())
  if (!merged) throw new Error('The figure parts do not share attributes')
  merged.computeBoundingSphere()
  return merged
}

/** The scale that makes the figure as tall as `heightM`. */
export function figureScale(heightM: number): number {
  return heightM / FIGURE_REFERENCE_HEIGHT_M
}

function placed(geometry: BufferGeometry, [x, y, z]: [number, number, number]): BufferGeometry {
  geometry.translate(x, y, z)
  return geometry
}

function scaled(geometry: BufferGeometry, x: number, y: number, z: number): BufferGeometry {
  geometry.scale(x, y, z)
  return geometry
}

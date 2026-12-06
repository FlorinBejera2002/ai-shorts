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

/** The parts of a dressed person, each drawn in its own colour: skin, hair and shoes, top, trousers. */
export type PersonPart = 'skin' | 'hair' | 'top' | 'bottom'
export const PERSON_PARTS: readonly PersonPart[] = ['skin', 'hair', 'top', 'bottom']

/**
 * A dressed standing person, feet on the origin and facing +z, at reference height: a
 * head with hair, a top with sleeves, trousers and shoes. Each part is one merged
 * geometry, so a crowd draws every part of every person in one call per part.
 */
export function createPersonGeometries(): Record<PersonPart, BufferGeometry> {
  const side = (build: (x: number) => BufferGeometry) => [build(-1), build(1)]
  const parts: Record<PersonPart, BufferGeometry[]> = {
    skin: [
      placed(new CylinderGeometry(0.045, 0.05, 0.1, RADIAL_SEGMENTS), [0, 1.5, 0]),
      placed(scaled(new SphereGeometry(0.098, HEAD.width, HEAD.height), 0.9, 1.1, 0.98), [0, 1.635, 0.005]),
      ...side((x) => placed(scaled(new SphereGeometry(0.045, SPHERE.width, SPHERE.height), 0.75, 1.3, 0.6), [x * 0.235, 0.82, 0.02]))
    ],
    hair: [
      // A cap over the crown and the back of the head, leaving the face clear.
      placed(
        tilted(scaled(new SphereGeometry(0.104, HEAD.width, HEAD.height, 0, Math.PI * 2, 0, Math.PI * 0.56), 0.92, 1.08, 1.02), -0.45),
        [0, 1.65, -0.012]
      ),
      ...side((x) => placed(scaled(new SphereGeometry(0.06, SPHERE.width, SPHERE.height), 0.85, 0.6, 1.9), [x * 0.09, 0.035, 0.04]))
    ],
    top: [
      placed(scaled(new CylinderGeometry(0.175, 0.15, 0.54, RADIAL_SEGMENTS), 1.05, 1, 0.64), [0, 1.2, 0]),
      ...side((x) => placed(new SphereGeometry(0.078, SPHERE.width, SPHERE.height), [x * 0.17, 1.4, 0])),
      ...side((x) => placed(leaning(new CapsuleGeometry(0.047, 0.24, CAP_SEGMENTS, 8), x * 0.07), [x * 0.212, 1.25, 0])),
      ...side((x) => placed(leaning(new CapsuleGeometry(0.042, 0.22, CAP_SEGMENTS, 8), x * 0.03), [x * 0.228, 1.0, 0.012]))
    ],
    bottom: [
      placed(scaled(new CylinderGeometry(0.155, 0.16, 0.16, RADIAL_SEGMENTS), 1.05, 1, 0.66), [0, 0.9, 0]),
      ...side((x) => placed(new CapsuleGeometry(0.068, 0.74, CAP_SEGMENTS, RADIAL_SEGMENTS), [x * 0.088, 0.47, 0]))
    ]
  }
  return {
    skin: mergedPart(parts.skin),
    hair: mergedPart(parts.hair),
    top: mergedPart(parts.top),
    bottom: mergedPart(parts.bottom)
  }
}

function mergedPart(parts: BufferGeometry[]): BufferGeometry {
  const merged = mergeGeometries(parts)
  parts.forEach((part) => part.dispose())
  if (!merged) throw new Error('The person parts do not share attributes')
  merged.computeBoundingSphere()
  return merged
}

/** Tilts a part forwards (positive) or backwards about the x axis. */
function tilted(geometry: BufferGeometry, radians: number): BufferGeometry {
  geometry.rotateX(radians)
  return geometry
}

/** Leans an arm away from the trunk, about the z axis. */
function leaning(geometry: BufferGeometry, radians: number): BufferGeometry {
  geometry.rotateZ(radians)
  return geometry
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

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
 * How a crowd member stands: arms at their sides, looking at a phone held in front of them,
 * or caught mid-stride. A crowd mixes them, so it does not read as a row of mannequins.
 */
export type PersonPose = 'standing' | 'phone' | 'stride'
export const PERSON_POSES: readonly PersonPose[] = ['standing', 'phone', 'stride']

/**
 * How a person wears their hair: cropped close to the head, long down to the shoulders, or
 * under a cap. A crowd mixes them, so heads do not read as a row of bare spheres.
 */
export type HairStyle = 'short' | 'long' | 'cap'
export const HAIR_STYLES: readonly HairStyle[] = ['short', 'long', 'cap']

/** A dressed person's build options: the hair, and whether the right hand is left free for whoever draws it holding a rig. */
export type PersonStyle = { hair?: HairStyle; freeRightHand?: boolean }

/** A stride swings each leg this far about the hip, in radians, and the opposite arm a little less. */
const STRIDE_LEG = 0.24
const STRIDE_ARM = 0.18
/** Holding a phone, the forearm rises about the elbow towards the chest. */
const PHONE_FOREARM = -1.2
/** At rest the forearms hang a little forward of the upper arms, as relaxed elbows do. */
const RELAXED_FOREARM = -0.18
/** Standing at rest, the weight sits on one leg: the other knee eases forward and the hips tilt a little. */
const WEIGHT_SHIFT = { leg: -0.07, hip: 0.035 }
const HIP = { x: 0.088, y: 0.88 }
const KNEE_Y = 0.47
const SHOULDER = { x: 0.2, y: 1.42 }
const ELBOW = { x: 0.22, y: 1.12 }
/** The right side of the figure, which holds a phone or a rig. */
export const RIGHT_SHOULDER = { x: SHOULDER.x, y: SHOULDER.y, z: 0 }

/**
 * A dressed person, feet on the origin and facing +z, at reference height: a head with
 * hair, a top with sleeves, trousers over tapered legs and shoes, in one of the crowd's poses.
 * Each part is one merged geometry, so a crowd draws every part of every person in one call
 * per part, pose and hair style.
 */
export function createPersonGeometries(
  pose: PersonPose = 'standing',
  { hair = 'short', freeRightHand = false }: PersonStyle = {}
): Record<PersonPart, BufferGeometry> {
  const side = (build: (x: number) => BufferGeometry) => [build(-1), build(1)]
  // The right arm is left out when someone else draws it holding the rig.
  const armSide = (build: (x: number) => BufferGeometry) => (freeRightHand ? [build(-1)] : side(build))
  // The leg of each side swings forward or back in a stride; the arm opposite it swings with it.
  // Standing, the left knee eases forward while the weight sits on the right leg.
  const legSwing = (x: number) => (pose === 'stride' ? x * STRIDE_LEG : pose === 'standing' && x < 0 ? WEIGHT_SHIFT.leg : 0)
  const leg = (x: number, geometry: BufferGeometry) => aboutPivot(geometry, [x * HIP.x, HIP.y, 0], legSwing(x))
  // Below the knee, a standing leg at rest bends back again, so the foot stays under the hip.
  const shin = (x: number, geometry: BufferGeometry) =>
    leg(x, pose === 'standing' && x < 0 ? aboutPivot(geometry, [x * HIP.x, KNEE_Y, 0], -WEIGHT_SHIFT.leg) : geometry)
  const armSwing = (x: number) => (pose === 'stride' ? -x * STRIDE_LEG * (STRIDE_ARM / STRIDE_LEG) : 0)
  const arm = (x: number, geometry: BufferGeometry) => aboutPivot(geometry, [x * SHOULDER.x, SHOULDER.y, 0], armSwing(x))
  // The phone hand is the right one (+x); its forearm and hand rise about the elbow.
  const forearm = (x: number, geometry: BufferGeometry) =>
    arm(x, aboutPivot(geometry, [x * ELBOW.x, ELBOW.y, 0], pose === 'phone' && x > 0 ? PHONE_FOREARM : RELAXED_FOREARM))
  const hips = (geometry: BufferGeometry) => (pose === 'standing' ? geometry.rotateZ(WEIGHT_SHIFT.hip) : geometry)
  const parts: Record<PersonPart, BufferGeometry[]> = {
    skin: [
      placed(new CylinderGeometry(0.045, 0.05, 0.1, RADIAL_SEGMENTS), [0, 1.5, 0]),
      placed(scaled(new SphereGeometry(0.098, HEAD.width, HEAD.height), 0.9, 1.1, 0.98), [0, 1.635, 0.005]),
      // Ears break the head's outline, so it reads as a head rather than a ball.
      ...side((x) => placed(scaled(new SphereGeometry(0.022, SPHERE.width, SPHERE.height), 0.5, 1, 0.8), [x * 0.088, 1.63, 0])),
      ...armSide((x) => forearm(x, placed(scaled(new SphereGeometry(0.045, SPHERE.width, SPHERE.height), 0.75, 1.3, 0.6), [x * 0.235, 0.82, 0.02])))
    ],
    hair: [
      ...hairGeometries(hair),
      // Shoes follow their legs.
      ...side((x) => shin(x, placed(scaled(new SphereGeometry(0.062, SPHERE.width, SPHERE.height), 0.85, 0.6, 1.9), [x * 0.09, 0.035, 0.04])))
    ],
    top: [
      // A trunk with a chest and a waist, and a hem over the hips.
      placed(scaled(new CylinderGeometry(0.18, 0.15, 0.5, RADIAL_SEGMENTS), 1.05, 1, 0.64), [0, 1.22, 0]),
      placed(scaled(new CylinderGeometry(0.15, 0.158, 0.1, RADIAL_SEGMENTS), 1.05, 1, 0.68), [0, 0.95, 0]),
      ...side((x) => placed(new SphereGeometry(0.08, SPHERE.width, SPHERE.height), [x * 0.17, 1.4, 0])),
      ...armSide((x) => arm(x, placed(leaning(new CylinderGeometry(0.05, 0.044, 0.3, 10), x * 0.07), [x * 0.212, 1.26, 0]))),
      ...armSide((x) => forearm(x, placed(leaning(new CylinderGeometry(0.044, 0.036, 0.28, 10), x * 0.03), [x * 0.228, 0.98, 0.012])))
    ],
    bottom: [
      hips(placed(scaled(new CylinderGeometry(0.155, 0.165, 0.16, RADIAL_SEGMENTS), 1.05, 1, 0.68), [0, 0.86, 0])),
      // Thighs taper to the knee and shins to the ankle, as trousers fall.
      ...side((x) => leg(x, placed(new CylinderGeometry(0.085, 0.064, HIP.y - KNEE_Y, RADIAL_SEGMENTS), [x * 0.088, (HIP.y + KNEE_Y) / 2, 0]))),
      ...side((x) => leg(x, placed(new SphereGeometry(0.064, SPHERE.width, SPHERE.height), [x * 0.088, KNEE_Y, 0]))),
      ...side((x) => shin(x, placed(new CylinderGeometry(0.062, 0.05, KNEE_Y - 0.06, RADIAL_SEGMENTS), [x * 0.088, (KNEE_Y + 0.06) / 2, 0])))
    ]
  }
  return {
    skin: mergedPart(parts.skin),
    hair: mergedPart(parts.hair),
    top: mergedPart(parts.top),
    bottom: mergedPart(parts.bottom)
  }
}

/**
 * The hair of a style, around a head centred at 1.635 m. Every style covers the crown and the
 * back of the head and leaves the face clear.
 */
function hairGeometries(style: HairStyle): BufferGeometry[] {
  const crown = (cover: number) =>
    placed(
      tilted(scaled(new SphereGeometry(0.106, HEAD.width, HEAD.height, 0, Math.PI * 2, 0, Math.PI * cover), 0.93, 1.08, 1.04), -0.45),
      [0, 1.65, -0.014]
    )
  if (style === 'long') {
    return [
      crown(0.6),
      // Hair falls behind the neck to the shoulders.
      placed(scaled(new CylinderGeometry(0.085, 0.1, 0.26, RADIAL_SEGMENTS, 1, true), 1.05, 1, 0.75), [0, 1.52, -0.035])
    ]
  }
  if (style === 'cap') {
    return [
      crown(0.5),
      // A peak over the brow.
      placed(scaled(new CylinderGeometry(0.075, 0.075, 0.012, RADIAL_SEGMENTS), 1, 1, 0.9), [0, 1.69, 0.1])
    ]
  }
  return [crown(0.56)]
}

/** Turns a placed part about a joint, forwards (negative) or backwards, about the x axis. */
function aboutPivot(geometry: BufferGeometry, [x, y, z]: [number, number, number], radians: number): BufferGeometry {
  if (radians === 0) return geometry
  geometry.translate(-x, -y, -z)
  geometry.rotateX(radians)
  geometry.translate(x, y, z)
  return geometry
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

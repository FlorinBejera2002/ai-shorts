import type { Vec3 } from '@/lib/camera-visualization'
import type { Crowd } from '@/lib/shoot'
import {
  type CrowdLayout,
  type FloorPoint,
  MAX_FEATURED_PEOPLE,
  type SetBounds,
  layoutCrowd
} from '@/lib/crowd-layout'
import { CapsuleGeometry, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import type { SetKind } from './environments/environment-kit'
import { StudioCrowd } from './studio-crowd'

/** What one scene puts in the set, measured in the set's frame: the person stands at the origin. */
export type PeopleScene = {
  /** The same scene always draws the same crowd. */
  seed: number
  crowd: Crowd
  featuredCount: number
  camera: FloorPoint
  /** Tangent of half the camera's horizontal field of view, which frames the featured people. */
  frameSlope: number
  /** The operator's route; the crowd keeps clear of it. */
  path: FloorPoint[]
}

const ORIGIN: FloorPoint = { x: 0, z: 0 }

/** Where the crowd of each set may walk, in the set's own frame. */
export const SET_CROWD_BOUNDS: Record<SetKind, SetBounds> = {
  outdoor: { minX: -6, maxX: 6, minZ: -8, maxZ: 0.5 },
  night_street: { minX: -5, maxX: 5, minZ: -6, maxZ: 0.5 },
  car_parked: { minX: -6, maxX: 6, minZ: -8, maxZ: 0.5 },
  room: { minX: -1.8, maxX: 1.8, minZ: -1.2, maxZ: 0.8 },
  public_interior: { minX: -3.2, maxX: 3.2, minZ: -1.6, maxZ: 0.8 }
}

/** A featured person is a dark silhouette: a capsule without a face, as tall as an adult. */
const SILHOUETTE_COLOUR = '#1c2029'
const SILHOUETTE_HEIGHT_M = 1.75
const SILHOUETTE_RADIUS_M = 0.22
const SILHOUETTE_BODY_M = SILHOUETTE_HEIGHT_M - 2 * SILHOUETTE_RADIUS_M
/** The second presenter is a neutral capsule of a presenter's height, beside the first. */
const PRESENTER_COLOUR = '#6d7480'
const PRESENTER_HEIGHT_M = 1.58
const PRESENTER_RADIUS_M = 0.2
const PRESENTER_BODY_M = PRESENTER_HEIGHT_M - 2 * PRESENTER_RADIUS_M
/** Metres to the camera's right, between the two presenters' centres. */
const SECOND_PRESENTER_SIDE_M = 0.8
/** Segments of a capsule: around its axis, and across each rounded cap. */
const CAPSULE_SEGMENTS = { radial: 10, cap: 4 }

/**
 * The people of one set: the crowd and the featured silhouettes, in the set's
 * frame. A set's people are built when the set is shown and disposed when the set
 * changes, so no geometry outlives its set.
 */
export class StudioPeople {
  readonly root = new Group()
  private readonly crowd: StudioCrowd
  private readonly silhouetteGeometry = new CapsuleGeometry(
    SILHOUETTE_RADIUS_M,
    SILHOUETTE_BODY_M,
    CAPSULE_SEGMENTS.cap,
    CAPSULE_SEGMENTS.radial
  )
  private readonly silhouetteMaterial = new MeshStandardMaterial({ color: SILHOUETTE_COLOUR, roughness: 0.9 })
  private readonly silhouettes: Mesh[]
  /** The scene the figures were laid out for; the layout is redone only when it changes. */
  private laidOut: PeopleScene | undefined

  constructor(readonly kind: SetKind) {
    this.crowd = new StudioCrowd()
    this.silhouettes = Array.from({ length: MAX_FEATURED_PEOPLE }, () => {
      const mesh = new Mesh(this.silhouetteGeometry, this.silhouetteMaterial)
      mesh.visible = false
      return mesh
    })
    this.root.add(this.crowd.root, ...this.silhouettes)
  }

  /**
   * Places the people of a scene on the set, in the set's frame. The layout is redone
   * only when a field it reads changes; the playhead does not move the people.
   */
  arrange(scene: PeopleScene) {
    if (this.laidOut && sameLayoutInputs(this.laidOut, scene)) return
    this.laidOut = scene
    this.setLayout(
      layoutCrowd({
        seed: scene.seed,
        crowd: scene.crowd,
        featuredCount: scene.featuredCount,
        subject: ORIGIN,
        camera: scene.camera,
        frameSlope: scene.frameSlope,
        path: scene.path,
        bounds: SET_CROWD_BOUNDS[this.kind]
      })
    )
  }

  private setLayout(layout: CrowdLayout) {
    this.crowd.setFigures(layout.figures)
    this.silhouettes.forEach((mesh, index) => {
      const person = layout.featured[index]
      mesh.visible = person !== undefined
      if (person) mesh.position.set(person.x, SILHOUETTE_HEIGHT_M / 2, person.z)
    })
  }

  /** Reduced quality hides the crowd and stops the people from casting shadows. */
  setQuality(full: boolean) {
    this.crowd.setVisible(full)
    this.crowd.setCastsShadows(full)
    for (const mesh of this.silhouettes) mesh.castShadow = full
  }

  dispose() {
    this.root.removeFromParent()
    this.crowd.dispose()
    this.silhouetteGeometry.dispose()
    this.silhouetteMaterial.dispose()
  }
}

/** The second presenter: a neutral capsule, not a likeness of anyone. */
export function createSecondPresenter(): Mesh {
  const mesh = new Mesh(
    new CapsuleGeometry(PRESENTER_RADIUS_M, PRESENTER_BODY_M, CAPSULE_SEGMENTS.cap, CAPSULE_SEGMENTS.radial),
    new MeshStandardMaterial({ color: PRESENTER_COLOUR, roughness: 0.75 })
  )
  mesh.position.y = PRESENTER_HEIGHT_M / 2
  mesh.castShadow = true
  mesh.visible = false
  return mesh
}

/**
 * Puts the second presenter beside the first, on the camera's right, at the
 * height of a standing person.
 */
export function placeSecondPresenter(presenter: Mesh, person: Vector3, cameraRight: Vector3) {
  const side = new Vector3(cameraRight.x, 0, cameraRight.z)
  if (side.lengthSq() > 0) side.normalize()
  presenter.position.copy(person).addScaledVector(side, SECOND_PRESENTER_SIDE_M)
  presenter.position.y = PRESENTER_HEIGHT_M / 2
}

/** Whether two scenes lay out the same people: only the fields the layout reads are compared. */
function sameLayoutInputs(a: PeopleScene, b: PeopleScene): boolean {
  return (
    a.seed === b.seed &&
    a.crowd === b.crowd &&
    a.featuredCount === b.featuredCount &&
    a.frameSlope === b.frameSlope &&
    a.camera.x === b.camera.x &&
    a.camera.z === b.camera.z &&
    a.path.length === b.path.length &&
    a.path.every((point, index) => point.x === b.path[index].x && point.z === b.path[index].z)
  )
}

/** The same scene always draws the same crowd: its seed comes from the set and where the subject stands. */
export function crowdSeed(kind: SetKind, subject: Vec3): number {
  return hashText(`${kind}|${subject.x.toFixed(3)}|${subject.y.toFixed(3)}|${subject.z.toFixed(3)}`)
}

/** FNV-1a, a small stable hash of a text. */
function hashText(text: string): number {
  let hash = 0x811c9dc5
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

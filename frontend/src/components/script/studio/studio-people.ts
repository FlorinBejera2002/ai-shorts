import type { Vec3 } from '@/lib/camera-visualization'
import type { Crowd } from '@/lib/shoot'
import {
  type CrowdLayout,
  type FloorPoint,
  MAX_FEATURED_PEOPLE,
  type SetBounds,
  layoutCrowd
} from '@/lib/crowd-layout'
import { BufferGeometry, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import type { SetKind } from './environments/environment-kit'
import { loadCrowdLooks } from './studio-crowd-model'
import { StudioCrowd } from './studio-crowd'
import { PERSON_PARTS, type PersonPart, createFigureGeometry, createPersonGeometries, figureScale } from './studio-figure'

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
  /** How far from the person the crowd may stand, where the photographed open ground ends; absent leaves the whole floor. */
  reach?: number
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

/** A featured person is a dark silhouette of the neutral figure, as tall as an adult. */
const SILHOUETTE_COLOUR = '#1c2029'
const SILHOUETTE_HEIGHT_M = 1.75
/** The second presenter is a dressed person of a presenter's height, beside the first, in plain colours. */
const PRESENTER_COLOURS: Record<PersonPart, string> = {
  skin: '#c99773',
  hair: '#2f2621',
  top: '#4b6a8a',
  bottom: '#2c3440'
}
const PRESENTER_HEIGHT_M = 1.58
/** Metres to the camera's right, between the two presenters' centres. */
const SECOND_PRESENTER_SIDE_M = 0.8

/**
 * The people of one set: the crowd and the featured silhouettes, in the set's
 * frame. A set's people are built when the set is shown and disposed when the set
 * changes, so no geometry outlives its set.
 */
export class StudioPeople {
  readonly root = new Group()
  private readonly crowd: StudioCrowd
  private readonly silhouetteGeometry: BufferGeometry = createFigureGeometry()
  private readonly silhouetteMaterial = new MeshStandardMaterial({ color: SILHOUETTE_COLOUR, roughness: 0.9 })
  private readonly silhouettes: Mesh[]
  /** The scene the figures were laid out for; the layout is redone only when it changes. */
  private laidOut: PeopleScene | undefined
  /** Set once the photographed-style bodies are requested, the first time a scene shows a crowd. */
  private looksRequested = false
  private disposed = false

  constructor(readonly kind: SetKind) {
    this.crowd = new StudioCrowd(kind)
    this.silhouettes = Array.from({ length: MAX_FEATURED_PEOPLE }, () => {
      const mesh = new Mesh(this.silhouetteGeometry, this.silhouetteMaterial)
      mesh.scale.setScalar(figureScale(SILHOUETTE_HEIGHT_M))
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
        bounds: withinReach(SET_CROWD_BOUNDS[this.kind], scene.reach)
      })
    )
  }

  private setLayout(layout: CrowdLayout) {
    this.crowd.setFigures(layout.figures)
    if (layout.figures.length > 0) this.requestCrowdLooks()
    this.silhouettes.forEach((mesh, index) => {
      const person = layout.featured[index]
      mesh.visible = person !== undefined
      if (person) mesh.position.set(person.x, 0, person.z)
    })
  }

  /** Loads the crowd bodies once; until they arrive, and if they fail, the procedural figures stay. */
  private requestCrowdLooks() {
    if (this.looksRequested) return
    this.looksRequested = true
    void loadCrowdLooks().then((looks) => {
      if (looks && !this.disposed) this.crowd.setLooks(looks)
    })
  }

  /** Reduced quality hides the crowd and stops the people from casting shadows. */
  setQuality(full: boolean) {
    this.crowd.setVisible(full)
    this.crowd.setCastsShadows(full)
    for (const mesh of this.silhouettes) mesh.castShadow = full
  }

  dispose() {
    this.disposed = true
    this.root.removeFromParent()
    this.crowd.dispose()
    this.silhouetteGeometry.dispose()
    this.silhouetteMaterial.dispose()
  }
}

/** The second presenter: a plainly dressed person, not a likeness of anyone. */
export function createSecondPresenter(): Group {
  const presenter = new Group()
  const geometries = createPersonGeometries()
  for (const part of PERSON_PARTS) {
    const mesh = new Mesh(geometries[part], new MeshStandardMaterial({ color: PRESENTER_COLOURS[part], roughness: 0.8 }))
    mesh.castShadow = true
    presenter.add(mesh)
  }
  presenter.scale.setScalar(figureScale(PRESENTER_HEIGHT_M))
  presenter.visible = false
  return presenter
}

/** Whether the second presenter casts its shadow: reduced quality turns it off. */
export function setSecondPresenterShadow(presenter: Group, casts: boolean) {
  for (const part of presenter.children) part.castShadow = casts
}

/**
 * Puts the second presenter beside the first, on the camera's right, at the
 * height of a standing person.
 */
export function placeSecondPresenter(presenter: Group, person: Vector3, cameraRight: Vector3) {
  const side = new Vector3(cameraRight.x, 0, cameraRight.z)
  if (side.lengthSq() > 0) side.normalize()
  presenter.position.copy(person).addScaledVector(side, SECOND_PRESENTER_SIDE_M)
  presenter.position.y = 0
}

/** Whether two scenes lay out the same people: only the fields the layout reads are compared. */
function sameLayoutInputs(a: PeopleScene, b: PeopleScene): boolean {
  return (
    a.seed === b.seed &&
    a.crowd === b.crowd &&
    a.featuredCount === b.featuredCount &&
    a.frameSlope === b.frameSlope &&
    a.reach === b.reach &&
    a.camera.x === b.camera.x &&
    a.camera.z === b.camera.z &&
    a.path.length === b.path.length &&
    a.path.every((point, index) => point.x === b.path[index].x && point.z === b.path[index].z)
  )
}

/** A set's floor cut to the square within `reach` of the person, who stands at the origin. */
function withinReach(bounds: SetBounds, reach: number | undefined): SetBounds {
  if (reach === undefined || !Number.isFinite(reach)) return bounds
  return {
    minX: Math.max(bounds.minX, -reach),
    maxX: Math.min(bounds.maxX, reach),
    minZ: Math.max(bounds.minZ, -reach),
    maxZ: Math.min(bounds.maxZ, reach)
  }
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

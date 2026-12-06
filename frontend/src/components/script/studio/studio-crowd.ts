import { type CrowdFigure, MAX_CROWD_FIGURES } from '@/lib/crowd-layout'
import {
  CapsuleGeometry,
  Color,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  Vector3
} from 'three'

/** Neutral tones of the crowd, dealt in turn. No faces and no colour of note. */
const TONES = ['#7c8390', '#a3a9b3', '#59606c'] as const
const BODY_RADIUS_M = 0.2
const BODY_LENGTH_M = 1.3
/** Height of the body capsule before it is scaled to a figure's height. */
const BODY_CAPSULE_HEIGHT_M = BODY_LENGTH_M + 2 * BODY_RADIUS_M
/** A plain sphere on top of the body reads as a head; it has no face. */
const HEAD_RADIUS_M = 0.12
const HEAD_SEGMENTS = { width: 12, height: 8 }

const UNIT_ROTATION = new Quaternion()

/**
 * The crowd of a set: at most MAX_CROWD_FIGURES standing, neutral figures, each a body
 * capsule with a head, drawn as two instanced meshes. The figures are written once
 * per layout; the crowd does not move, so it costs nothing to draw again.
 */
export class StudioCrowd {
  readonly root = new Group()
  private readonly bodies: InstancedMesh
  private readonly heads: InstancedMesh
  private readonly bodyGeometry = new CapsuleGeometry(BODY_RADIUS_M, BODY_LENGTH_M, 4, 10)
  private readonly headGeometry = new SphereGeometry(HEAD_RADIUS_M, HEAD_SEGMENTS.width, HEAD_SEGMENTS.height)
  private readonly material = new MeshStandardMaterial({ roughness: 0.8 })
  private readonly matrix = new Matrix4()
  private readonly scale = new Vector3()
  private readonly position = new Vector3()

  constructor() {
    this.bodies = this.instancedMesh(this.bodyGeometry)
    this.heads = this.instancedMesh(this.headGeometry)
    this.root.add(this.bodies, this.heads)
  }

  /** Places the figures of a layout on the floor of the set. */
  setFigures(figures: readonly CrowdFigure[]) {
    figures.forEach((figure, index) => this.writeFigure(figure, index))
    this.bodies.count = figures.length
    this.heads.count = figures.length
    this.bodies.instanceMatrix.needsUpdate = true
    this.heads.instanceMatrix.needsUpdate = true
  }

  private writeFigure(figure: CrowdFigure, index: number) {
    const bodyHeight = figure.heightM - 2 * HEAD_RADIUS_M
    this.position.set(figure.x, bodyHeight / 2, figure.z)
    this.scale.set(1, bodyHeight / BODY_CAPSULE_HEIGHT_M, 1)
    this.bodies.setMatrixAt(index, this.matrix.compose(this.position, UNIT_ROTATION, this.scale))
    this.position.set(figure.x, figure.heightM - HEAD_RADIUS_M, figure.z)
    this.scale.set(1, 1, 1)
    this.heads.setMatrixAt(index, this.matrix.compose(this.position, UNIT_ROTATION, this.scale))
  }

  setVisible(visible: boolean) {
    this.root.visible = visible
  }

  setCastsShadows(casts: boolean) {
    this.bodies.castShadow = casts
    this.heads.castShadow = casts
  }

  /** Removes the crowd from its parent and frees its geometry and material. */
  dispose() {
    this.root.removeFromParent()
    this.bodies.dispose()
    this.heads.dispose()
    this.bodyGeometry.dispose()
    this.headGeometry.dispose()
    this.material.dispose()
  }

  private instancedMesh(geometry: CapsuleGeometry | SphereGeometry): InstancedMesh {
    const mesh = new InstancedMesh(geometry, this.material, MAX_CROWD_FIGURES)
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.count = 0
    // The instances spread over the set, which the mesh's own bounds do not cover.
    mesh.frustumCulled = false
    mesh.castShadow = true
    mesh.receiveShadow = true
    for (let index = 0; index < MAX_CROWD_FIGURES; index += 1) {
      mesh.setColorAt(index, new Color(TONES[index % TONES.length]))
    }
    return mesh
  }
}

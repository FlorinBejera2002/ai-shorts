import { type CrowdFigure, MAX_CROWD_FIGURES } from '@/lib/crowd-layout'
import {
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  Vector3
} from 'three'
import { createFigureGeometry, figureScale } from './studio-figure'

/** Light to mid neutral tones of the crowd, dealt in turn. No faces and no colour of note. */
const TONES = ['#b8bec8', '#9ca3ae', '#c9ced6', '#8a919c'] as const

const UNIT_ROTATION = new Quaternion()

/**
 * The crowd of a set: at most MAX_CROWD_FIGURES standing, neutral figures drawn as one
 * instanced mesh. The figures are written once per layout; the crowd does not move, so
 * it costs nothing to draw again.
 */
export class StudioCrowd {
  readonly root = new Group()
  private readonly figures: InstancedMesh
  private readonly geometry: BufferGeometry = createFigureGeometry()
  private readonly material = new MeshStandardMaterial({ roughness: 0.8 })
  private readonly matrix = new Matrix4()
  private readonly scale = new Vector3()
  private readonly position = new Vector3()

  constructor() {
    this.figures = this.instancedMesh()
    this.root.add(this.figures)
  }

  /** Places the figures of a layout on the floor of the set. */
  setFigures(figures: readonly CrowdFigure[]) {
    figures.forEach((figure, index) => this.writeFigure(figure, index))
    this.figures.count = figures.length
    this.figures.instanceMatrix.needsUpdate = true
  }

  private writeFigure(figure: CrowdFigure, index: number) {
    this.position.set(figure.x, 0, figure.z)
    this.scale.setScalar(figureScale(figure.heightM))
    this.figures.setMatrixAt(index, this.matrix.compose(this.position, UNIT_ROTATION, this.scale))
  }

  setVisible(visible: boolean) {
    this.root.visible = visible
  }

  setCastsShadows(casts: boolean) {
    this.figures.castShadow = casts
  }

  /** Removes the crowd from its parent and frees its geometry and material. */
  dispose() {
    this.root.removeFromParent()
    this.figures.dispose()
    this.geometry.dispose()
    this.material.dispose()
  }

  private instancedMesh(): InstancedMesh {
    const mesh = new InstancedMesh(this.geometry, this.material, MAX_CROWD_FIGURES)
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

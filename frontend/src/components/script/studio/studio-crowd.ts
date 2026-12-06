import { type CrowdFigure, MAX_CROWD_FIGURES } from '@/lib/crowd-layout'
import {
  BufferGeometry,
  CanvasTexture,
  Color,
  DynamicDrawUsage,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3
} from 'three'
import { PERSON_PARTS, type PersonPart, createPersonGeometries, figureScale } from './studio-figure'

/**
 * The colours of each part of a crowd member. Clothes are matte everyday tones, never
 * white, so the crowd stays a calm background to the presenter; skin and hair vary.
 */
const PART_TONES: Record<PersonPart, readonly string[]> = {
  skin: ['#e7c2a4', '#d6a482', '#bf8a64', '#9b6b4a', '#6f4a33', '#efd0b8', '#c99773'],
  hair: ['#1f1b18', '#3b2a1f', '#5b3f2a', '#2a2623', '#7a6550', '#a3855c', '#4a4440'],
  top: ['#33363b', '#262d39', '#6a3434', '#45473a', '#8a7f6c', '#36424f', '#4b5a6b', '#6b4f3a', '#2f4a43', '#8d949b', '#5e6b4a', '#7a5a6a'],
  bottom: ['#1f2530', '#2c3440', '#3b3d42', '#4a4036', '#24282e', '#55606e', '#6b6458', '#3a4a5e']
}
/** Strides through each part's tones, so neighbours rarely share a whole outfit. */
const PART_STRIDE: Record<PersonPart, number> = { skin: 3, hair: 2, top: 5, bottom: 3 }
/** Figures are a little wider or narrower than the reference build. */
const BUILD_RANGE = { min: 0.9, max: 1.12 }
/** The soft contact shadow under each figure, in metres across at reference height. */
const CONTACT_SHADOW_SIZE_M = 0.95
const CONTACT_SHADOW_OPACITY = 0.55
/** The contact shadows lie just above the floor, under the sun's shadow catcher. */
const CONTACT_SHADOW_LIFT_M = 0.001
const CONTACT_SHADOW_TEXTURE_PX = 64

const FLAT = new Quaternion().setFromEuler(new Euler(-Math.PI / 2, 0, 0))

/**
 * The crowd of a set: at most MAX_CROWD_FIGURES standing, dressed people, each part drawn
 * as one instanced mesh, and a soft contact shadow under each drawn as another. The figures
 * are written once per layout; the crowd does not move, so it costs nothing to draw again.
 */
export class StudioCrowd {
  readonly root = new Group()
  /** One instanced mesh per part of the person; the parts of a figure share its matrix. */
  private readonly parts: InstancedMesh[]
  private readonly shadows: InstancedMesh
  private readonly geometries: Record<PersonPart, BufferGeometry> = createPersonGeometries()
  private readonly material = new MeshStandardMaterial({ roughness: 0.92, metalness: 0 })
  private readonly shadowGeometry = new PlaneGeometry(1, 1)
  private readonly shadowTexture = createContactShadowTexture()
  private readonly shadowMaterial = new MeshBasicMaterial({
    color: '#000000',
    alphaMap: this.shadowTexture,
    transparent: true,
    opacity: CONTACT_SHADOW_OPACITY,
    depthWrite: false
  })
  private readonly matrix = new Matrix4()
  private readonly scale = new Vector3()
  private readonly position = new Vector3()
  private readonly turn = new Quaternion()
  private readonly up = new Vector3(0, 1, 0)

  constructor() {
    this.parts = PERSON_PARTS.map((part) => this.instancedMesh(part))
    this.shadows = new InstancedMesh(this.shadowGeometry, this.shadowMaterial, MAX_CROWD_FIGURES)
    this.shadows.count = 0
    this.shadows.frustumCulled = false
    this.shadows.renderOrder = -1
    this.root.add(this.shadows, ...this.parts)
  }

  /** Places the figures of a layout on the floor of the set. */
  setFigures(figures: readonly CrowdFigure[]) {
    figures.forEach((figure, index) => this.writeFigure(figure, index))
    for (const mesh of [...this.parts, this.shadows]) {
      mesh.count = figures.length
      mesh.instanceMatrix.needsUpdate = true
    }
  }

  private writeFigure(figure: CrowdFigure, index: number) {
    const height = figureScale(figure.heightM)
    const variation = figureVariation(figure)
    const build = BUILD_RANGE.min + (BUILD_RANGE.max - BUILD_RANGE.min) * variation
    this.position.set(figure.x, 0, figure.z)
    this.scale.set(height * build, height, height * build)
    this.turn.setFromAxisAngle(this.up, variation * Math.PI * 2)
    this.matrix.compose(this.position, this.turn, this.scale)
    for (const mesh of this.parts) mesh.setMatrixAt(index, this.matrix)
    this.position.y = CONTACT_SHADOW_LIFT_M
    this.scale.set(CONTACT_SHADOW_SIZE_M * height * build, CONTACT_SHADOW_SIZE_M * height, 1)
    this.shadows.setMatrixAt(index, this.matrix.compose(this.position, FLAT, this.scale))
  }

  setVisible(visible: boolean) {
    this.root.visible = visible
  }

  setCastsShadows(casts: boolean) {
    for (const mesh of this.parts) mesh.castShadow = casts
  }

  /** Removes the crowd from its parent and frees its geometries, materials and texture. */
  dispose() {
    this.root.removeFromParent()
    for (const mesh of this.parts) mesh.dispose()
    this.shadows.dispose()
    for (const geometry of Object.values(this.geometries)) geometry.dispose()
    this.material.dispose()
    this.shadowGeometry.dispose()
    this.shadowMaterial.dispose()
    this.shadowTexture.dispose()
  }

  private instancedMesh(part: PersonPart): InstancedMesh {
    const mesh = new InstancedMesh(this.geometries[part], this.material, MAX_CROWD_FIGURES)
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.count = 0
    // The instances spread over the set, which the mesh's own bounds do not cover.
    mesh.frustumCulled = false
    mesh.castShadow = true
    mesh.receiveShadow = true
    // Tones are dealt in a stride that does not repeat a neighbour's colour.
    const tones = PART_TONES[part]
    for (let index = 0; index < MAX_CROWD_FIGURES; index += 1) {
      mesh.setColorAt(index, new Color(tones[(index * PART_STRIDE[part]) % tones.length]))
    }
    return mesh
  }
}

/** A stable share in [0, 1) from where a figure stands, for its build and the way it faces. */
function figureVariation({ x, z }: CrowdFigure): number {
  const value = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453
  return value - Math.floor(value)
}

/** A round, soft-edged shadow: dark in the middle, fading to nothing at the edge. */
function createContactShadowTexture(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = CONTACT_SHADOW_TEXTURE_PX
  canvas.height = CONTACT_SHADOW_TEXTURE_PX
  const context = canvas.getContext('2d')
  if (context) {
    const middle = CONTACT_SHADOW_TEXTURE_PX / 2
    const gradient = context.createRadialGradient(middle, middle, 0, middle, middle, middle)
    gradient.addColorStop(0, '#ffffff')
    gradient.addColorStop(0.35, '#b0b0b0')
    gradient.addColorStop(1, '#000000')
    context.fillStyle = gradient
    context.fillRect(0, 0, CONTACT_SHADOW_TEXTURE_PX, CONTACT_SHADOW_TEXTURE_PX)
  }
  return new CanvasTexture(canvas)
}

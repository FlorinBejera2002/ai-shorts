import { type CrowdFigure, MAX_CROWD_FIGURES } from '@/lib/crowd-layout'
import {
  type CrowdLook,
  type CrowdPiece,
  type CrowdRole,
  dealShade,
  dealTone,
  floorIndex,
  floorShare
} from '@/lib/crowd-look'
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
import type { SetKind } from './environments/environment-kit'
import { HAIR_STYLES, PERSON_PARTS, PERSON_POSES, createPersonGeometries, figureScale } from './studio-figure'

/** Figures are a little wider or narrower than the reference build. */
const BUILD_RANGE = { min: 0.9, max: 1.12 }
/** The soft contact shadow under each figure, in metres across at reference height: about the footprint of a body. */
const CONTACT_SHADOW_SIZE_M = 0.6
const CONTACT_SHADOW_OPACITY = 0.7
/**
 * The darkest the feet of a figure get from ground shade, as a share of its lit colour. Light from
 * above reaches the lower body less, so the figure sits in its own shade instead of lighting flat.
 */
const GROUND_SHADE_FLOOR = 0.5
/** Height of the ground shade's full blend, in metres; above it the figure takes the light in full. */
const GROUND_SHADE_HEIGHT_M = 0.9
/** The brightness of the crowd per set: at night the crowd stands in the dark, not under the set's light. */
const BRIGHTNESS_BY_SET: Partial<Record<SetKind, number>> = { night_street: 0.72 }
/** The contact shadows lie just above the floor, under the sun's shadow catcher. */
const CONTACT_SHADOW_LIFT_M = 0.001
const CONTACT_SHADOW_TEXTURE_PX = 64
/** Salts that give the build and the hair their own shares, apart from the turn and the body. */
const BUILD_SALT = 1
const HAIR_SALT = 2

const FLAT = new Quaternion().setFromEuler(new Euler(-Math.PI / 2, 0, 0))

/** One drawn part: an instanced mesh and how many of its slots this layout has filled. */
type DrawnPiece = { role: CrowdRole; mesh: InstancedMesh; used: number }
/** A body as drawn: its parts, and the hair it may wear. */
type DrawnLook = { pieces: DrawnPiece[]; hairs: DrawnPiece[] }

/**
 * The crowd of a set: at most MAX_CROWD_FIGURES dressed people, each body part drawn as one
 * instanced mesh and a soft contact shadow under each drawn as another. The crowd starts with
 * procedural figures and swaps to the photographed-style bodies once they load. The figures are
 * written once per layout; the crowd does not move, so it costs nothing to draw again.
 */
export class StudioCrowd {
  readonly root = new Group()
  private looks: DrawnLook[] = []
  /** Geometries this crowd made itself (the procedural figures); a loaded model is shared and kept. */
  private ownedGeometries: BufferGeometry[] = []
  private figures: readonly CrowdFigure[] = []
  private readonly shadows: InstancedMesh
  private readonly material = createCrowdMaterial()
  /** Parts with their own colours from their geometry, such as a model's face or belt. */
  private readonly fixedMaterial = createCrowdMaterial({ vertexColors: true })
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
  private readonly tone = new Color()

  constructor(kind: SetKind) {
    const brightness = BRIGHTNESS_BY_SET[kind] ?? 1
    this.material.color.setScalar(brightness)
    this.fixedMaterial.color.setScalar(brightness)
    this.shadows = new InstancedMesh(this.shadowGeometry, this.shadowMaterial, MAX_CROWD_FIGURES)
    this.shadows.count = 0
    this.shadows.frustumCulled = false
    this.shadows.renderOrder = -1
    this.root.add(this.shadows)
    const procedural = proceduralLooks()
    this.setLooks(procedural.looks, procedural.geometries)
  }

  /**
   * Draws the crowd with these looks, in place of the ones it has. The geometries given are
   * owned by this crowd and freed with it; a loaded model's geometries are shared and kept.
   */
  setLooks(looks: readonly CrowdLook[], ownedGeometries: BufferGeometry[] = []) {
    this.releaseDrawn()
    this.ownedGeometries = ownedGeometries
    this.looks = looks.map((look) => ({
      pieces: look.pieces.map((piece) => this.drawPiece(piece)),
      hairs: look.hairs.map((piece) => this.drawPiece(piece))
    }))
    this.writeFigures()
  }

  /** Places the figures of a layout on the floor of the set. */
  setFigures(figures: readonly CrowdFigure[]) {
    this.figures = figures
    this.writeFigures()
  }

  /** Writes every figure into the parts of the look it wears; a figure keeps its look wherever the crowd is laid out. */
  private writeFigures() {
    for (const piece of this.allPieces()) piece.used = 0
    this.figures.forEach((figure, index) => {
      if (this.looks.length === 0) return
      const look = this.looks[floorIndex(figure.x, figure.z, this.looks.length)]!
      const hair = look.hairs[floorIndex(figure.x, figure.z, look.hairs.length, HAIR_SALT)]
      this.writeFigure(figure, index, [...look.pieces, ...(hair ? [hair] : [])])
    })
    for (const piece of this.allPieces()) {
      piece.mesh.count = piece.used
      piece.mesh.instanceMatrix.needsUpdate = true
      if (piece.mesh.instanceColor) piece.mesh.instanceColor.needsUpdate = true
    }
    this.shadows.count = this.figures.length
    this.shadows.instanceMatrix.needsUpdate = true
  }

  /** Writes one figure into each of its drawn parts, and its contact shadow. */
  private writeFigure(figure: CrowdFigure, index: number, parts: DrawnPiece[]) {
    const height = figureScale(figure.heightM)
    const variation = floorShare(figure.x, figure.z)
    const shade = dealShade(index)
    const build = BUILD_RANGE.min + (BUILD_RANGE.max - BUILD_RANGE.min) * floorShare(figure.x, figure.z, BUILD_SALT)
    this.position.set(figure.x, 0, figure.z)
    this.scale.set(height * build, height, height * build)
    this.turn.setFromAxisAngle(this.up, variation * Math.PI * 2)
    this.matrix.compose(this.position, this.turn, this.scale)
    for (const part of parts) {
      part.mesh.setMatrixAt(part.used, this.matrix)
      if (part.role !== 'fixed') part.mesh.setColorAt(part.used, this.tone.set(dealTone(part.role, index)).multiplyScalar(shade))
      part.used += 1
    }
    this.position.y = CONTACT_SHADOW_LIFT_M
    this.scale.set(CONTACT_SHADOW_SIZE_M * height * build, CONTACT_SHADOW_SIZE_M * height, 1)
    this.shadows.setMatrixAt(index, this.matrix.compose(this.position, FLAT, this.scale))
  }

  setVisible(visible: boolean) {
    this.root.visible = visible
  }

  setCastsShadows(casts: boolean) {
    for (const piece of this.allPieces()) piece.mesh.castShadow = casts
  }

  /** Removes the crowd from its parent and frees what it owns: its meshes, its own geometries and textures. */
  dispose() {
    this.root.removeFromParent()
    this.releaseDrawn()
    this.shadows.dispose()
    this.material.dispose()
    this.fixedMaterial.dispose()
    this.shadowGeometry.dispose()
    this.shadowMaterial.dispose()
    this.shadowTexture.dispose()
  }

  private allPieces(): DrawnPiece[] {
    return this.looks.flatMap((look) => [...look.pieces, ...look.hairs])
  }

  /** Removes the drawn parts of the current looks and frees the geometries this crowd owns. */
  private releaseDrawn() {
    for (const piece of this.allPieces()) {
      this.root.remove(piece.mesh)
      piece.mesh.dispose()
    }
    for (const geometry of this.ownedGeometries) geometry.dispose()
    this.ownedGeometries = []
    this.looks = []
  }

  private drawPiece({ role, geometry }: CrowdPiece): DrawnPiece {
    const mesh = new InstancedMesh(geometry, role === 'fixed' ? this.fixedMaterial : this.material, MAX_CROWD_FIGURES)
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.count = 0
    // The instances spread over the set, which the mesh's own bounds do not cover.
    mesh.frustumCulled = false
    mesh.castShadow = true
    mesh.receiveShadow = true
    // Tinted parts need an instance colour for every slot; fixed parts keep their geometry's colours.
    if (role !== 'fixed') {
      for (let index = 0; index < MAX_CROWD_FIGURES; index += 1) mesh.setColorAt(index, this.tone.set('#808080'))
    }
    this.root.add(mesh)
    return { role, mesh, used: 0 }
  }
}

/** A matte material for the crowd, darkened towards the feet by ground shade. */
function createCrowdMaterial({ vertexColors = false }: { vertexColors?: boolean } = {}): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ roughness: 0.92, metalness: 0, vertexColors })
  addGroundShade(material)
  return material
}

/**
 * Darkens each figure towards its feet, where the light from above reaches less. The shade follows the
 * figure's own height, so it reads the same on the procedural figures and on the photographed bodies.
 */
function addGroundShade(material: MeshStandardMaterial) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vBodyHeight;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvBodyHeight = position.y;`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vBodyHeight;`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>\ndiffuseColor.rgb *= mix(${GROUND_SHADE_FLOOR.toFixed(3)}, 1.0, smoothstep(0.0, ${GROUND_SHADE_HEIGHT_M.toFixed(3)}, vBodyHeight));`
      )
  }
  material.customProgramCacheKey = () => 'crowd-ground-shade'
}

/** The procedural figures: every pose and hair style, drawn from the figure code when no model is loaded. */
function proceduralLooks(): { looks: CrowdLook[]; geometries: BufferGeometry[] } {
  const geometries: BufferGeometry[] = []
  const looks = PERSON_POSES.flatMap((pose) =>
    HAIR_STYLES.map((hair) => {
      const parts = createPersonGeometries(pose, { hair })
      geometries.push(...PERSON_PARTS.map((part) => parts[part]))
      return { pieces: PERSON_PARTS.map((part) => ({ role: part, geometry: parts[part] })), hairs: [] }
    })
  )
  return { looks, geometries }
}

/** Creates a round, soft-edged shadow: dark in the middle, fading to nothing at the edge. */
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

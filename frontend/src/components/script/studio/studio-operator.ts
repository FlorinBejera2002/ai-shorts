import type { CameraPose, Vec3 } from '@/lib/camera-visualization'
import type { MotionMark, MotionPath } from '@/lib/motion-path'
import {
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  CylinderGeometry,
  Group,
  Line,
  LineDashedMaterial,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Points,
  PointsMaterial,
  SRGBColorSpace,
  Sprite,
  SpriteMaterial,
  Vector3
} from 'three'
import { dark } from './studio-props'
import { toStudio } from './studio-space'

/** What the coach draws of a moving camera: the route it walks, whether the operator walks with it, and the operator's label. */
export type OperatorMotion = {
  path: MotionPath
  walking: boolean
  label: string
}

/** Metres the operator stands behind the camera, on the line it looks along. */
const BEHIND_METRES = 0.55
/** The operator is a neutral capsule about 1.2 m tall, centred at this height. */
const BODY_CENTRE_Y = 0.6
const BODY_RADIUS = 0.17
const BODY_LENGTH = 0.85
const SHOULDER_Y = 1.3
const ARM_RADIUS = 0.035
const BOB_METRES = 0.03
const BOB_HERTZ = 2
/** The label floats this far above the shoulder, and is this wide in metres. */
const LABEL_RISE_M = 0.35
const LABEL_WIDTH_M = 0.7
/** The route and the marks lie just above the floor, so they do not flicker into it. */
const ROUTE_HEIGHT = 0.02
const TICK_SIZE = 0.05
const MARK_SIZE = 0.3
const MARK_INK = '#152035'
const MARK_PAPER = '#ffffff'
const MARK_PIXELS = 128
const LABEL_PIXELS = { width: 256, height: 64 }

const routeMaterial = new LineDashedMaterial({
  color: MARK_PAPER,
  dashSize: 0.06,
  gapSize: 0.045,
  transparent: true,
  opacity: 0.8
})

const UP = new Vector3(0, 1, 0)

/**
 * The walked path on the floor, its A, B and C marks and its reference ticks, and the
 * operator who carries the rig, labelled. Built once per path and moved with the
 * playhead; a tripod or a legacy scene never shows it.
 */
export class StudioOperator {
  readonly root = new Group()
  private readonly route = new Group()
  private readonly figure = new Mesh(
    new CapsuleGeometry(BODY_RADIUS, BODY_LENGTH, 4, 12),
    new MeshStandardMaterial({ color: '#5f6778', roughness: 0.75 })
  )
  private readonly arm = new Mesh(new CylinderGeometry(ARM_RADIUS, ARM_RADIUS, 1, 8), dark)
  private readonly label = new Sprite(new SpriteMaterial({ transparent: true, depthWrite: false }))
  private labelled: string | undefined
  private routed: MotionPath | undefined

  constructor() {
    this.figure.castShadow = true
    this.arm.castShadow = true
    this.label.scale.set(LABEL_WIDTH_M, (LABEL_WIDTH_M * LABEL_PIXELS.height) / LABEL_PIXELS.width, 1)
    this.root.add(this.route, this.figure, this.arm, this.label)
  }

  /** Draws the route of a path; the same path is not drawn twice. */
  setRoute(path: MotionPath) {
    if (path === this.routed) return
    this.routed = path
    disposeTree(this.route)
    this.route.clear()
    this.route.add(routeLine(path), tickPoints(path), ...path.marks.map(markMesh))
  }

  /** Writes the operator's label, redrawn only when the text changes. */
  setLabel(text: string) {
    if (text === this.labelled) return
    this.labelled = text
    const material = this.label.material as SpriteMaterial
    material.map?.dispose()
    material.map = labelTexture(text)
    material.needsUpdate = true
  }

  /**
   * Stands the operator behind the camera and runs the arm to the lens. A walking
   * operator bobs with each step; the bob follows the playhead, so reduced motion,
   * which holds the playhead still, keeps the figure still too.
   */
  place(camera: CameraPose, seconds: number, walking: boolean) {
    const heading = horizontalHeading(camera.forward)
    const footprint = {
      x: camera.position.x - heading.x * BEHIND_METRES,
      y: 0,
      z: camera.position.z - heading.z * BEHIND_METRES
    }
    const bob = walking ? BOB_METRES * Math.sin(2 * Math.PI * BOB_HERTZ * seconds) : 0
    const body = toStudio({ ...footprint, y: BODY_CENTRE_Y + bob })
    this.figure.position.copy(body)
    const shoulder = toStudio({ ...footprint, y: SHOULDER_Y + bob })
    placeBetween(this.arm, shoulder, toStudio(camera.position))
    this.label.position.copy(toStudio({ ...footprint, y: SHOULDER_Y + bob + LABEL_RISE_M }))
  }

  /** Frees what the operator owns: its route, figure, arm and label. The shared arm material and the route material stay. */
  dispose() {
    disposeTree(this.route)
    this.figure.geometry.dispose()
    ;(this.figure.material as Material).dispose()
    this.arm.geometry.dispose()
    const labelMaterial = this.label.material as SpriteMaterial
    labelMaterial.map?.dispose()
    labelMaterial.dispose()
  }
}

function horizontalHeading({ x, z }: Vec3): Pick<Vec3, 'x' | 'z'> {
  const length = Math.hypot(x, z)
  return length < 1e-6 ? { x: 0, z: 1 } : { x: x / length, z: z / length }
}

/** Stretches a unit cylinder from one point to another. */
function placeBetween(mesh: Mesh, from: Vector3, to: Vector3) {
  const direction = to.clone().sub(from)
  const length = direction.length()
  mesh.position.copy(from).addScaledVector(direction, 0.5)
  mesh.quaternion.setFromUnitVectors(UP, length > 0 ? direction.normalize() : UP)
  mesh.scale.set(1, Math.max(length, 1e-4), 1)
}

function routeLine(path: MotionPath): Line {
  const points = path.ticks.map((tick) => toStudio({ x: tick.x, y: ROUTE_HEIGHT, z: tick.z }))
  const line = new Line(new BufferGeometry().setFromPoints(points), routeMaterial)
  line.computeLineDistances()
  return line
}

/** A small reference dot on the route at every tick, every half second of the move. */
function tickPoints(path: MotionPath): Points {
  const points = path.ticks.map((tick) => toStudio({ x: tick.x, y: ROUTE_HEIGHT, z: tick.z }))
  return new Points(
    new BufferGeometry().setFromPoints(points),
    new PointsMaterial({ color: MARK_PAPER, size: TICK_SIZE, sizeAttenuation: true, transparent: true, opacity: 0.9 })
  )
}

function markMesh(mark: MotionMark): Mesh {
  const mesh = new Mesh(
    new PlaneGeometry(MARK_SIZE, MARK_SIZE),
    new MeshBasicMaterial({ map: markTexture(mark.id), transparent: true, depthWrite: false })
  )
  mesh.rotation.x = -Math.PI / 2
  mesh.position.copy(toStudio({ x: mark.x, y: ROUTE_HEIGHT, z: mark.z }))
  return mesh
}

/** A paper disc with the mark's letter, drawn once for each mark. */
function markTexture(letter: string): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = MARK_PIXELS
  canvas.height = MARK_PIXELS
  const context = canvas.getContext('2d')
  const centre = MARK_PIXELS / 2
  if (context) {
    context.beginPath()
    context.arc(centre, centre, centre - 6, 0, Math.PI * 2)
    context.fillStyle = MARK_PAPER
    context.fill()
    context.lineWidth = 6
    context.strokeStyle = MARK_INK
    context.stroke()
    context.fillStyle = MARK_INK
    context.font = `600 ${MARK_PIXELS * 0.5}px system-ui, sans-serif`
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillText(letter, centre, centre + 4)
  }
  return paperTexture(canvas)
}

/** A paper pill with the operator's label, drawn for each new label text. */
function labelTexture(text: string): CanvasTexture {
  const { width, height } = LABEL_PIXELS
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (context) {
    context.beginPath()
    context.roundRect(4, 4, width - 8, height - 8, (height - 8) / 2)
    context.fillStyle = MARK_PAPER
    context.fill()
    context.fillStyle = MARK_INK
    context.font = `600 28px system-ui, sans-serif`
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillText(text, width / 2, height / 2 + 2)
  }
  return paperTexture(canvas)
}

function paperTexture(canvas: HTMLCanvasElement): CanvasTexture {
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

/** Frees what a rebuilt route owns: its geometries, point and mark materials and textures. The shared route material stays. */
function disposeTree(group: Object3D) {
  group.traverse((child) => {
    if (child instanceof Line) child.geometry.dispose()
    if (child instanceof Points) {
      child.geometry.dispose()
      ;(child.material as Material).dispose()
    }
    if (!(child instanceof Mesh)) return
    child.geometry.dispose()
    const material = child.material as MeshBasicMaterial
    material.map?.dispose()
    material.dispose()
  })
}

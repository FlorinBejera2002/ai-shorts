import {
  BufferGeometry,
  type Camera,
  CanvasTexture,
  Group,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  OrthographicCamera,
  PerspectiveCamera,
  SRGBColorSpace,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3
} from 'three'

/** Label height on screen, in CSS pixels, whatever the size of the view. */
const LABEL_PIXELS = 16
/** Drawn over the set, so the tape is never hidden behind a stand or the person. */
const ON_TOP = 10
const LABEL_GAP = 3

/** Quiet marks: the set stays the subject, the measures are there when looked for. */
const tape = new LineBasicMaterial({
  color: '#ffffff',
  depthTest: false,
  transparent: true,
  opacity: 0.45,
  toneMapped: false
})
const end = new MeshBasicMaterial({
  color: '#ffffff',
  depthTest: false,
  transparent: true,
  opacity: 0.7,
  toneMapped: false
})
const endShape = new SphereGeometry(0.012, 12, 8)

type Label = { sprite: Sprite; aspect: number; anchor: Vector3 }
type Box = { x: number; y: number; width: number }

/** Distances and heights laid over the views from outside the shot, as a tape measure would. */
export class StudioMeasures {
  readonly group = new Group()
  private labels: Label[] = []
  private format = metresFormat('en')

  constructor() {
    this.group.renderOrder = ON_TOP
  }

  /** Starts a new set of measures; the previous ones are released. */
  reset(locale: string) {
    this.format = metresFormat(locale)
    this.dispose()
  }

  /** A straight tape between two points, with its length in the middle. */
  distance(from: Vector3, to: Vector3) {
    const line = new Line(new BufferGeometry().setFromPoints([from, to]), tape)
    line.renderOrder = ON_TOP
    this.group.add(line, this.endPoint(from), this.endPoint(to))
    this.label(this.metres(from.distanceTo(to)), from.clone().lerp(to, 0.5))
  }

  /** The height of a point above the floor, written just above it. */
  height(point: Vector3, lift: number) {
    this.label(`↕ ${this.metres(point.y)}`, point.clone().setY(point.y + lift))
  }

  /**
   * Keeps every label the same size on screen, near or far, and moves a label
   * down until it no longer covers one placed before it.
   */
  fit(viewer: Camera, size: { width: number; height: number }) {
    const up = new Vector3(0, 1, 0).applyQuaternion(viewer.quaternion)
    const placed: Box[] = []
    for (const { sprite, aspect, anchor } of this.labels) {
      const metresPerPixel = visibleHeight(viewer, anchor) / size.height
      const screen = anchor.clone().project(viewer)
      const box = {
        x: ((screen.x + 1) / 2) * size.width,
        y: ((1 - screen.y) / 2) * size.height,
        width: LABEL_PIXELS * aspect
      }
      let shift = 0
      while (shift < LABEL_PIXELS * 6 && placed.some((other) => overlaps(other, { ...box, y: box.y + shift }))) {
        shift += LABEL_PIXELS + LABEL_GAP
      }
      placed.push({ ...box, y: box.y + shift })
      sprite.position.copy(anchor).addScaledVector(up, -shift * metresPerPixel)
      sprite.scale.set(LABEL_PIXELS * aspect * metresPerPixel, LABEL_PIXELS * metresPerPixel, 1)
    }
  }

  dispose() {
    for (const { sprite } of this.labels) {
      sprite.material.map?.dispose()
      sprite.material.dispose()
    }
    this.labels = []
    this.group.traverse((child: Object3D) => {
      if (child instanceof Line) child.geometry.dispose()
    })
    this.group.clear()
  }

  private metres(value: number) {
    return `${this.format.format(value)} m`
  }

  private endPoint(position: Vector3) {
    const point = new Mesh(endShape, end)
    point.position.copy(position)
    point.renderOrder = ON_TOP
    return point
  }

  private label(text: string, position: Vector3) {
    const { texture, aspect } = labelTexture(text)
    const sprite = new Sprite(
      new SpriteMaterial({ map: texture, depthTest: false, transparent: true, toneMapped: false })
    )
    sprite.position.copy(position)
    sprite.renderOrder = ON_TOP + 1
    this.labels.push({ sprite, aspect, anchor: position.clone() })
    this.group.add(sprite)
  }
}

const formats = new Map<string, Intl.NumberFormat>()

/** Centimetre precision, as read on a tape; one formatter per language. */
function metresFormat(locale: string) {
  let format = formats.get(locale)
  if (!format) {
    format = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    formats.set(locale, format)
  }
  return format
}

function overlaps(a: Box, b: Box) {
  return (
    Math.abs(a.x - b.x) < (a.width + b.width) / 2 + LABEL_GAP &&
    Math.abs(a.y - b.y) < LABEL_PIXELS + LABEL_GAP
  )
}

/** Height of the scene visible at a point, in metres. */
function visibleHeight(viewer: Camera, point: Vector3) {
  if (viewer instanceof OrthographicCamera) return (viewer.top - viewer.bottom) / viewer.zoom
  if (viewer instanceof PerspectiveCamera) {
    const depth = point.clone().applyMatrix4(viewer.matrixWorldInverse).z
    return 2 * Math.abs(depth) * Math.tan((viewer.fov * Math.PI) / 360)
  }
  return 1
}

/** Small white text on a see-through navy pill, drawn sharp enough for high density screens. */
function labelTexture(text: string) {
  const scale = 4
  const font = `500 ${10.5 * scale}px Inter, system-ui, sans-serif`
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')!
  context.font = font
  const height = LABEL_PIXELS * scale
  const width = Math.ceil(context.measureText(text).width + 12 * scale)
  canvas.width = width
  canvas.height = height
  context.font = font
  context.fillStyle = 'rgba(21, 32, 53, 0.55)'
  context.beginPath()
  context.roundRect(0, 0, width, height, height / 2)
  context.fill()
  context.fillStyle = 'rgba(255, 255, 255, 0.92)'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(text, width / 2, height / 2 + scale * 0.75)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return { texture, aspect: width / height }
}

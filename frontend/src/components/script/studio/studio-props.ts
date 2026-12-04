import type { NormalizedCameraScene } from '@/lib/camera-visualization'
import {
  BufferGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LineSegments,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  PlaneGeometry,
  SRGBColorSpace,
  Vector3
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const TABLE = { width: 1.3, depth: 0.62, top: 0.7625, thickness: 0.035, z: 0.52 }
const BACKDROP = { width: 60, curve: 1, height: 9, front: 30 }

const dark = new MeshStandardMaterial({ color: '#17191d', metalness: 0.6, roughness: 0.38 })
const glass = new MeshStandardMaterial({ color: '#05070b', roughness: 0.08 })
const softboxShade = new MeshBasicMaterial({ color: '#17191d', side: DoubleSide })
const softboxGlow = new MeshBasicMaterial({ color: new Color(3, 2.85, 2.6) })
const screen = new MeshBasicMaterial({ color: '#8e9bb0' })

function part(geometry: BufferGeometry, material: Material = dark, position?: [number, number, number]) {
  const mesh = new Mesh(geometry, material)
  if (position) mesh.position.set(...position)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

function rod(from: Vector3, to: Vector3, radius: number) {
  const direction = to.clone().sub(from)
  const mesh = part(new CylinderGeometry(radius, radius, direction.length(), 16))
  mesh.position.copy(from).addScaledVector(direction, 0.5)
  mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), direction.normalize())
  return mesh
}

/** Seamless studio paper: a floor that curves up into the wall behind the person. */
export function createBackdrop() {
  const { width, curve, height, front } = BACKDROP
  const profile: [number, number][] = [[front, 0]]
  for (let step = 0; step <= 24; step += 1) {
    const angle = (step / 24) * (Math.PI / 2)
    profile.push([-Math.sin(angle) * curve, (1 - Math.cos(angle)) * curve])
  }
  profile.push([-curve, height])
  const geometry = new BufferGeometry()
  geometry.setAttribute(
    'position',
    new Float32BufferAttribute(profile.flatMap(([z, y]) => [-width, y, z, width, y, z]), 3)
  )
  geometry.setIndex(
    profile.slice(1).flatMap((_, index) => {
      const corner = index * 2
      return [corner, corner + 1, corner + 2, corner + 1, corner + 3, corner + 2]
    })
  )
  geometry.computeVertexNormals()
  const mesh = new Mesh(
    geometry,
    new MeshStandardMaterial({ color: '#b4b1ab', roughness: 0.95, envMapIntensity: 0.55 })
  )
  mesh.receiveShadow = true
  return mesh
}

export function createTable() {
  const table = new Group()
  const top = new RoundedBoxGeometry(TABLE.width, TABLE.thickness, TABLE.depth, 4, 0.012)
  const wood = new MeshStandardMaterial({ map: woodTexture(), roughness: 0.5 })
  table.add(part(top, wood, [0, TABLE.top - TABLE.thickness / 2, TABLE.z]))
  const legHeight = TABLE.top - TABLE.thickness
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      table.add(
        part(new CylinderGeometry(0.014, 0.014, legHeight, 16), dark, [
          x * (TABLE.width / 2 - 0.07),
          legHeight / 2,
          TABLE.z + z * (TABLE.depth / 2 - 0.06)
        ])
      )
    }
  }
  return table
}

/** A plain package: the person's own product takes its place. */
export function createProduct() {
  const product = part(
    new RoundedBoxGeometry(0.11, 0.17, 0.06, 5, 0.008),
    new MeshStandardMaterial({ color: '#f4efe6', roughness: 0.6 })
  )
  product.add(
    part(
      new RoundedBoxGeometry(0.112, 0.07, 0.062, 5, 0.006),
      new MeshStandardMaterial({ color: '#8e9bb0', roughness: 0.6 }),
      [0, -0.03, 0]
    )
  )
  return product
}

/** The recording device, looking along +z, on the support it needs. */
export function createRig(
  { device, frameAspect }: NormalizedCameraScene,
  position: Vector3,
  forward: Vector3
) {
  const rig = new Group()
  const head = new Group()
  head.add(createDevice(device))
  if (frameAspect < 1 && device !== 'webcam') head.children[0]!.rotation.z = Math.PI / 2
  head.position.copy(position)
  head.lookAt(position.clone().add(forward))
  rig.add(head, createStand(position, forward))
  return rig
}

/** Devices lie in landscape; the lens sits at the origin. */
function createDevice(device: NormalizedCameraScene['device']) {
  const body = new Group()
  const lens = (radius: number, length: number, z: number, x = 0, y = 0) => {
    const mesh = part(new CylinderGeometry(radius, radius, length, 32), dark, [x, y, z])
    const front = part(new CylinderGeometry(radius * 0.8, radius * 0.8, 0.002, 32), glass, [
      x,
      y,
      z + length / 2
    ])
    mesh.rotation.x = Math.PI / 2
    front.rotation.x = Math.PI / 2
    body.add(mesh, front)
  }
  const back = (width: number, height: number, z: number) => {
    const display = part(new PlaneGeometry(width, height), screen, [0, 0, z])
    display.rotation.y = Math.PI
    body.add(display)
  }
  switch (device) {
    case 'camera':
      body.add(
        part(new RoundedBoxGeometry(0.135, 0.09, 0.06, 4, 0.012), dark, [0, 0, -0.09]),
        part(new RoundedBoxGeometry(0.05, 0.03, 0.05, 4, 0.008), dark, [0, 0.055, -0.09])
      )
      lens(0.035, 0.07, -0.03)
      back(0.075, 0.05, -0.1205)
      break
    case 'webcam':
      body.add(part(new RoundedBoxGeometry(0.1, 0.028, 0.024, 4, 0.01), dark, [0, 0, -0.016]))
      lens(0.01, 0.006, -0.003)
      break
    case 'action':
      body.add(part(new RoundedBoxGeometry(0.071, 0.05, 0.034, 4, 0.006), dark, [0, 0, -0.02]))
      lens(0.013, 0.008, -0.002, 0.018, 0.008)
      back(0.055, 0.036, -0.0375)
      break
    case 'pocket':
      body.add(part(new RoundedBoxGeometry(0.04, 0.034, 0.034, 4, 0.01), dark, [0, 0, -0.02]))
      lens(0.013, 0.008, -0.002)
      break
    default:
      body.add(part(new RoundedBoxGeometry(0.152, 0.074, 0.009, 5, 0.0044), dark, [0, 0, -0.006]))
      lens(0.007, 0.004, -0.001, 0.06, 0.02)
      lens(0.007, 0.004, -0.001, 0.043, 0.02)
      lens(0.007, 0.004, -0.001, 0.0515, 0.003)
      back(0.146, 0.068, -0.0107)
  }
  return body
}

function createStand(position: Vector3, forward: Vector3) {
  const stand = new Group()
  // A camera over a table hangs from an arm, beside the frame it films.
  const overhead = forward.y < -0.7
  const base = overhead ? new Vector3(position.x + 0.85, 0, position.z) : position.clone().setY(0)
  const top = new Vector3(base.x, position.y + (overhead ? 0.03 : -0.05), base.z)
  if (!overhead) top.addScaledVector(forward, -0.03).setY(position.y - 0.05)
  base.x = top.x
  base.z = top.z
  const hub = new Vector3(base.x, top.y * 0.62, base.z)
  stand.add(rod(top, new Vector3(base.x, top.y * 0.3, base.z), 0.009))
  if (overhead) stand.add(rod(top, new Vector3(position.x, top.y, position.z), 0.009))
  for (let leg = 0; leg < 3; leg += 1) {
    const angle = (leg * Math.PI * 2) / 3 + 0.5
    const reach = Math.min(0.42, top.y * 0.32)
    stand.add(
      rod(hub, new Vector3(base.x + Math.sin(angle) * reach, 0.01, base.z + Math.cos(angle) * reach), 0.011)
    )
  }
  return stand
}

/** A lit softbox on its stand, aimed at the person. */
export function createSoftbox(position: Vector3, target: Vector3) {
  const softbox = new Group()
  const head = new Group()
  head.add(new Mesh(new PlaneGeometry(0.8, 0.8), softboxGlow))
  const cone = new ConeGeometry(Math.SQRT1_2 * 0.81, 0.42, 4, 1, true)
  cone.rotateY(Math.PI / 4)
  cone.rotateX(-Math.PI / 2)
  const shell = new Mesh(cone, softboxShade)
  shell.position.z = -0.212
  head.add(shell)
  head.position.copy(position)
  head.lookAt(target)
  const back = new Vector3(0, 0, -0.3).applyQuaternion(head.quaternion).add(position)
  softbox.add(head, rod(back, back.clone().setY(0), 0.013))
  return softbox
}

export function disposeProps(object: Object3D) {
  object.traverse((child) => {
    if (child instanceof Mesh || child instanceof LineSegments) child.geometry.dispose()
  })
}

function woodTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const context = canvas.getContext('2d')!
  // Repeatable grain, so the same table appears on every screen.
  let seed = 7
  const random = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  context.fillStyle = '#b98e62'
  context.fillRect(0, 0, canvas.width, canvas.height)
  for (let line = 0; line < 900; line += 1) {
    const y = random() * canvas.height
    context.strokeStyle = `rgb(${90 + random() * 50} ${55 + random() * 30} 30 / ${random() * 13}%)`
    context.lineWidth = 0.5 + random() * 2
    context.beginPath()
    context.moveTo(0, y)
    context.bezierCurveTo(300, y + random() * 14 - 7, 700, y + random() * 14 - 7, 1024, y + random() * 8 - 4)
    context.stroke()
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

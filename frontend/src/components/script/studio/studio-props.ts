import {
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  LineSegments,
  type Material,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  SRGBColorSpace,
  Vector3
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const TABLE = { width: 1.3, depth: 0.62, top: 0.7625, thickness: 0.035, z: 0.52 }
const BACKDROP = { width: 60, curve: 1, height: 9, front: 30 }

export const dark = new MeshStandardMaterial({ color: '#17191d', metalness: 0.6, roughness: 0.38 })

export function part(
  geometry: BufferGeometry,
  material: Material = dark,
  position?: [number, number, number]) {
  const mesh = new Mesh(geometry, material)
  if (position) mesh.position.set(...position)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

/** A tube from one point to another. */
export function rod(from: Vector3, to: Vector3, radius: number, material: Material = dark) {
  const direction = to.clone().sub(from)
  const mesh = part(new CylinderGeometry(radius, radius, direction.length(), 16), material)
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

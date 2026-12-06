import {
  CylinderGeometry,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  type Object3D,
  TorusGeometry
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { EnvironmentKit } from './environment-kit'
import {
  block,
  createAmbientLight,
  createSkyDome,
  createSunLight,
  glass,
  ground,
  placeAmbient,
  placeSkyDome,
  placeSun
} from './environment-props'

const ASPHALT = '#4d4f54'
/** A dark metallic paint under a clear coat, which mirrors the street round the car. */
const PAINT = { color: '#2c3646', metalness: 0.55, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.08 }
const RIM = '#b9bec6'
const TRIM = '#2b2d32'
const DASHBOARD = '#23252a'
const UPHOLSTERY = '#3a3c42'
const TYRE = '#18191c'
/**
 * Interior of a parked car, in metres. The person sits at the origin with the windscreen
 * at -z, facing the lens on the dashboard. The cabin floor stands FLOOR above the street,
 * so the person's legs are hidden in the seat and the car's body, and they read as seated.
 */
const FLOOR = 0.45
/** The person sits on the passenger side: the cabin's centre is this far to their side. */
const CABIN_X = -0.33
const CABIN = { halfWidth: 0.95, front: -1.9, back: 1.4, roof: FLOOR + 1.4, sill: FLOOR + 0.55 }
const LENGTH = CABIN.back - CABIN.front
const CENTRE_Z = (CABIN.back + CABIN.front) / 2
const WALL_THICKNESS = 0.06
const GLASS_TOP = CABIN.roof - 0.07
/** The seat cushion meets the person's hips; the back and the headrest stand behind them. */
const SEAT = { width: 0.54, cushionTop: FLOOR + 0.42, depth: 0.56, backHeight: 0.66, back: 0.2 }
const DRIVER_X = CABIN_X * 2
const BONNET = 1
const WHEEL_RADIUS = 0.3

/** A parked car with no driver: the sky shows through the glass, the sun comes in. */
export function createEnvironmentKit(): EnvironmentKit {
  const root = new Group()
  const dome = createSkyDome()
  const sun = createSunLight()
  const ambient = createAmbientLight()
  const cabin = seat(0)
  const cabinParts = new Set<Object3D>(cabin)
  const groundRoad = ground(ASPHALT)
  /** The set's own sky, road and lights, which a photo of the street replaces. */
  const surroundings = new Set<Object3D>([dome.root, groundRoad, sun, sun.target, ambient])
  root.add(
    dome.root,
    groundRoad,
    ...body(),
    block([2 * CABIN.halfWidth, 0.04, LENGTH], TRIM, [CABIN_X, FLOOR - 0.02, CENTRE_Z]),
    ...sideWalls(),
    ...endWalls(),
    ...roof(),
    ...lamps(),
    block([2 * CABIN.halfWidth - 0.1, 0.3, 0.45], DASHBOARD, [CABIN_X, CABIN.sill - 0.05, CABIN.front + 0.3]),
    steeringWheel(),
    ...cabin,
    ...seat(DRIVER_X),
    block([2 * CABIN.halfWidth - 0.1, 0.38, 0.5], UPHOLSTERY, [CABIN_X, FLOOR + 0.19, CABIN.back - 0.4]),
    block([2 * CABIN.halfWidth - 0.1, 0.6, 0.12], UPHOLSTERY, [CABIN_X, FLOOR + 0.68, CABIN.back - 0.12]),
    sun,
    sun.target,
    ambient
  )
  return {
    root,
    facesLens: true,
    showCabinOnly(cabinOnly) {
      for (const child of root.children) child.visible = !cabinOnly || cabinParts.has(child)
    },
    showVehicleOnly(vehicleOnly) {
      if (!vehicleOnly) return
      for (const child of root.children) child.visible = !surroundings.has(child)
    },
    update(lighting) {
      placeSkyDome(dome, lighting)
      placeSun(sun, lighting)
      placeAmbient(ambient, lighting)
    }
  }
}

/** The car's painted body below the windows, with its bonnet, boot and wheels. */
function body() {
  const width = 2 * CABIN.halfWidth + 0.08
  const base = 0.16
  const parts: Object3D[] = [
    paintBlock([width, FLOOR - base + 0.06, LENGTH + 2 * BONNET], [CABIN_X, (FLOOR + base) / 2, CENTRE_Z], 0.08),
    paintBlock([width, 0.42, BONNET + 0.1], [CABIN_X, FLOOR + 0.17, CABIN.front - BONNET / 2], 0.12, -0.06),
    paintBlock([width, 0.42, BONNET * 0.7 + 0.1], [CABIN_X, FLOOR + 0.17, CABIN.back + BONNET * 0.35], 0.12, 0.05)
  ]
  const tyre = new MeshStandardMaterial({ color: TYRE, roughness: 0.95 })
  const rim = new MeshStandardMaterial({ color: RIM, metalness: 0.8, roughness: 0.3 })
  for (const x of [-1, 1]) {
    for (const z of [CABIN.front - 0.45, CABIN.back + 0.1]) {
      const wheel = new Group()
      wheel.position.set(CABIN_X + x * (CABIN.halfWidth + 0.02), WHEEL_RADIUS, z)
      // A rounded tyre round an alloy rim, its face to the outside of the car.
      const rubber = new Mesh(new TorusGeometry(WHEEL_RADIUS - 0.07, 0.07, 12, 32), tyre)
      rubber.rotation.y = Math.PI / 2
      rubber.scale.set(1, 1, 1.5)
      const alloy = new Mesh(new CylinderGeometry(WHEEL_RADIUS - 0.1, WHEEL_RADIUS - 0.1, 0.16, 24), rim)
      alloy.rotation.z = Math.PI / 2
      for (const part of [rubber, alloy]) part.castShadow = true
      wheel.add(rubber, alloy)
      parts.push(wheel)
    }
  }
  return parts
}

/** A front seat: the cushion round the hips, the back and the headrest behind the person. */
function seat(x: number) {
  const backTop = SEAT.cushionTop + SEAT.backHeight
  return [
    block([SEAT.width, SEAT.cushionTop - FLOOR, SEAT.depth], UPHOLSTERY, [x, (SEAT.cushionTop + FLOOR) / 2, -0.08]),
    block([SEAT.width - 0.02, SEAT.backHeight, 0.13], UPHOLSTERY, [x, SEAT.cushionTop + SEAT.backHeight / 2, SEAT.back]),
    block([0.28, 0.2, 0.11], UPHOLSTERY, [x, backTop + 0.14, SEAT.back + 0.01])
  ]
}

/**
 * A painted panel of the body with rounded edges, tipped about the car's width by `pitch`
 * radians, as a bonnet slopes to the bumper.
 */
function paintBlock(size: [number, number, number], position: [number, number, number], radius: number, pitch = 0): Mesh {
  const mesh = new Mesh(new RoundedBoxGeometry(...size, 3, radius), new MeshPhysicalMaterial(PAINT))
  mesh.position.set(...position)
  mesh.rotation.x = pitch
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

/** The roof over the cabin on four slim pillars; the windows between them show the person inside. */
function roof() {
  const width = 2 * CABIN.halfWidth + 0.04
  const front = CABIN.front + 0.45
  const back = CABIN.back - 0.1
  const parts: Object3D[] = [paintBlock([width, 0.07, back - front], [CABIN_X, CABIN.roof + 0.02, (front + back) / 2], 0.03)]
  const height = CABIN.roof - CABIN.sill
  for (const x of [-1, 1]) {
    for (const z of [front, back, (front + back) / 2 + 0.15]) {
      parts.push(block([0.07, height, 0.08], TRIM, [CABIN_X + x * CABIN.halfWidth, CABIN.sill + height / 2, z]))
    }
  }
  return parts
}

/** Head and tail lamps, so the car reads which way it faces. */
function lamps() {
  const parts: Mesh[] = []
  const y = FLOOR + 0.22
  for (const x of [-1, 1]) {
    const side = CABIN_X + x * (CABIN.halfWidth - 0.22)
    parts.push(
      lamp([0.36, 0.1, 0.04], '#f4f1e8', [side, y, CABIN.front - BONNET - 0.06]),
      lamp([0.32, 0.09, 0.04], '#a0161d', [side, y + 0.04, CABIN.back + BONNET * 0.7 + 0.06])
    )
  }
  return parts
}

function lamp(size: [number, number, number], colour: string, position: [number, number, number]): Mesh {
  const mesh = new Mesh(new RoundedBoxGeometry(...size, 2, 0.015), new MeshStandardMaterial({ color: colour, roughness: 0.2, emissive: colour, emissiveIntensity: 0.15 }))
  mesh.position.set(...position)
  return mesh
}

function steeringWheel() {
  const wheel = new Mesh(new TorusGeometry(0.18, 0.025, 10, 32), new MeshStandardMaterial({ color: DASHBOARD, roughness: 0.7 }))
  wheel.position.set(DRIVER_X, CABIN.sill + 0.12, CABIN.front + 0.75)
  wheel.rotation.x = -0.35
  wheel.castShadow = true
  return wheel
}

/** Each side: a sill and a roof rail in solid colour, with the window glass between them. */
function sideWalls() {
  const walls = []
  for (const side of [-1, 1]) {
    const x = CABIN_X + side * CABIN.halfWidth
    const rotation = side < 0 ? Math.PI / 2 : -Math.PI / 2
    walls.push(
      paintBlock([WALL_THICKNESS + 0.04, CABIN.sill - FLOOR, LENGTH], [x, (CABIN.sill + FLOOR) / 2, CENTRE_Z], 0.02),
      block([WALL_THICKNESS, CABIN.roof - GLASS_TOP, LENGTH], TRIM, [x, (CABIN.roof + GLASS_TOP) / 2, CENTRE_Z]),
      glass([LENGTH, GLASS_TOP - CABIN.sill], [x, (GLASS_TOP + CABIN.sill) / 2, CENTRE_Z], [0, rotation, 0])
    )
  }
  return walls
}

function endWalls() {
  const windscreenHeight = GLASS_TOP - CABIN.sill
  const width = 2 * CABIN.halfWidth
  return [
    paintBlock([width, CABIN.sill - FLOOR, WALL_THICKNESS + 0.04], [CABIN_X, (CABIN.sill + FLOOR) / 2, CABIN.front], 0.02),
    glass([width, windscreenHeight], [CABIN_X, (GLASS_TOP + CABIN.sill) / 2, CABIN.front], [0, 0, 0]),
    paintBlock([width, CABIN.sill - FLOOR, WALL_THICKNESS + 0.04], [CABIN_X, (CABIN.sill + FLOOR) / 2, CABIN.back], 0.02),
    glass([width, windscreenHeight], [CABIN_X, (GLASS_TOP + CABIN.sill) / 2, CABIN.back], [0, Math.PI, 0])
  ]
}

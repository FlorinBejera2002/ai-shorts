import { CylinderGeometry, Group, Mesh, MeshStandardMaterial, type Object3D, TorusGeometry } from 'three'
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
const PAINT = '#3e4757'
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
  root.add(
    dome.root,
    ground(ASPHALT),
    ...body(),
    block([2 * CABIN.halfWidth, 0.04, LENGTH], TRIM, [CABIN_X, FLOOR - 0.02, CENTRE_Z]),
    ...sideWalls(),
    ...endWalls(),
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
  const base = 0.12
  const parts = [
    block([width, FLOOR - base, LENGTH + 2 * BONNET], PAINT, [CABIN_X, (FLOOR + base) / 2, CENTRE_Z]),
    block([width, 0.4, BONNET], PAINT, [CABIN_X, FLOOR + 0.2, CABIN.front - BONNET / 2]),
    block([width, 0.4, BONNET * 0.7], PAINT, [CABIN_X, FLOOR + 0.2, CABIN.back + BONNET * 0.35])
  ]
  const tyre = new MeshStandardMaterial({ color: TYRE, roughness: 0.95 })
  for (const x of [-1, 1]) {
    for (const z of [CABIN.front - 0.45, CABIN.back + 0.1]) {
      const wheel = new Mesh(new CylinderGeometry(WHEEL_RADIUS, WHEEL_RADIUS, 0.22, 20), tyre)
      wheel.rotation.z = Math.PI / 2
      wheel.position.set(CABIN_X + x * (CABIN.halfWidth + 0.02), WHEEL_RADIUS, z)
      wheel.castShadow = true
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
      block([WALL_THICKNESS, CABIN.sill - FLOOR, LENGTH], PAINT, [x, (CABIN.sill + FLOOR) / 2, CENTRE_Z]),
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
    block([width, CABIN.sill - FLOOR, WALL_THICKNESS], PAINT, [CABIN_X, (CABIN.sill + FLOOR) / 2, CABIN.front]),
    glass([width, windscreenHeight], [CABIN_X, (GLASS_TOP + CABIN.sill) / 2, CABIN.front], [0, 0, 0]),
    block([width, CABIN.sill - FLOOR, WALL_THICKNESS], PAINT, [CABIN_X, (CABIN.sill + FLOOR) / 2, CABIN.back]),
    glass([width, windscreenHeight], [CABIN_X, (GLASS_TOP + CABIN.sill) / 2, CABIN.back], [0, Math.PI, 0])
  ]
}

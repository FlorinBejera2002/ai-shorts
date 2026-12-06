import { Group, Mesh, MeshStandardMaterial, TorusGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { EnvironmentKit } from './environment-kit'
import { block, createAmbientLight, createSkyDome, createSunLight, ground, placeAmbient, placeSkyDome, placeSun } from './environment-props'

/*
 * The procedural cabin of a parked car. A real photo of the car's interior replaces it whenever one
 * is ready; this set stays as the fallback until then, or if the photo fails to load. It is the
 * interior only, seen from inside: the photo is taken from inside the car too.
 */

const ASPHALT = '#4d4f54'
const DASHBOARD = '#23252a'
const UPHOLSTERY = '#3a3c42'
const PLASTIC_DARK = '#17191d'
const TRIM = '#2b2d32'

type Vec3 = [number, number, number]
/**
 * Interior of a parked car, in metres. The person sits at the origin with the windscreen
 * at -z, facing the lens on the dashboard. The cabin floor stands FLOOR above the street,
 * so the person's legs are hidden in the seat and the car's body, and they read as seated.
 */
const FLOOR = 0.45
/** The person sits on the passenger side: the cabin's centre is this far to their side. */
const CABIN_X = -0.33
/** The cabin's walls stand under the side glass, and its roof is the car's roof, in metres. */
const CABIN = { halfWidth: 0.85, front: -1.9, back: 1.4, roof: 1.85, sill: 1.0 }
const LENGTH = CABIN.back - CABIN.front
const CENTRE_Z = (CABIN.back + CABIN.front) / 2
const WALL_THICKNESS = 0.06
/** The seat cushion meets the person's hips; the back and the headrest stand behind them. */
const SEAT = { width: 0.54, cushionTop: FLOOR + 0.42, depth: 0.56, backHeight: 0.66, back: 0.2 }
const DRIVER_X = CABIN_X * 2

/** A parked car with no driver: the sky shows through the glass, the sun comes in. */
export function createEnvironmentKit(): EnvironmentKit {
  const root = new Group()
  const dome = createSkyDome()
  const sun = createSunLight()
  const ambient = createAmbientLight()
  const groundRoad = ground(ASPHALT)
  root.add(
    dome.root,
    groundRoad,
    block([2 * CABIN.halfWidth, 0.04, LENGTH], TRIM, [CABIN_X, FLOOR - 0.02, CENTRE_Z]),
    ...interiorWalls(),
    softBlock([2 * CABIN.halfWidth - 0.1, 0.3, 0.45], DASHBOARD, [CABIN_X, CABIN.sill - 0.05, CABIN.front + 0.3], 0.05),
    ...dashboardDetails(),
    steeringWheel(),
    ...seat(0),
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
    update(lighting) {
      placeSkyDome(dome, lighting)
      placeSun(sun, lighting)
      placeAmbient(ambient, lighting)
    }
  }
}

/** Dark door trims and the rear bulkhead, which show behind the side glass. */
function interiorWalls(): Mesh[] {
  const height = CABIN.sill - FLOOR
  const walls: Mesh[] = []
  for (const side of [-1, 1]) {
    const x = CABIN_X + side * (CABIN.halfWidth - WALL_THICKNESS)
    walls.push(block([WALL_THICKNESS, height, LENGTH], TRIM, [x, FLOOR + height / 2, CENTRE_Z]))
  }
  walls.push(block([2 * CABIN.halfWidth, height, WALL_THICKNESS], TRIM, [CABIN_X, FLOOR + height / 2, CABIN.back]))
  return walls
}

/** A front seat: the cushion round the hips, the back and the headrest behind the person. */
function seat(x: number) {
  const backTop = SEAT.cushionTop + SEAT.backHeight
  return [
    softBlock([SEAT.width, SEAT.cushionTop - FLOOR, SEAT.depth], UPHOLSTERY, [x, (SEAT.cushionTop + FLOOR) / 2, -0.08], 0.06),
    softBlock([SEAT.width - 0.02, SEAT.backHeight, 0.13], UPHOLSTERY, [x, SEAT.cushionTop + SEAT.backHeight / 2, SEAT.back], 0.05),
    softBlock([0.28, 0.2, 0.11], UPHOLSTERY, [x, backTop + 0.14, SEAT.back + 0.01], 0.04)
  ]
}

/** A padded block with rounded edges, so upholstery catches the light instead of reading as a crate. */
function softBlock(size: Vec3, colour: string, position: Vec3, radius: number): Mesh {
  const mesh = new Mesh(new RoundedBoxGeometry(...size, 4, radius), new MeshStandardMaterial({ color: colour, roughness: 0.85 }))
  mesh.position.set(...position)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

/** The air vents, instrument hood and centre console that break up the flat dashboard. */
function dashboardDetails(): Mesh[] {
  const top = CABIN.sill - 0.2
  return [
    block([2 * CABIN.halfWidth - 0.3, 0.04, 0.22], PLASTIC_DARK, [CABIN_X, top, CABIN.front + 0.25]),
    block([0.5, 0.1, 0.02], PLASTIC_DARK, [CABIN_X - 0.45, top - 0.02, CABIN.front + 0.12]),
    block([0.5, 0.1, 0.02], PLASTIC_DARK, [CABIN_X + 0.45, top - 0.02, CABIN.front + 0.12]),
    block([0.22, 0.2, 0.5], DASHBOARD, [CABIN_X, FLOOR + 0.3, CABIN.front + 0.6]),
    block([0.18, 0.1, 0.02], '#0d1116', [CABIN_X, top - 0.05, CABIN.front + 0.15])
  ]
}

function steeringWheel() {
  const wheel = new Mesh(new TorusGeometry(0.18, 0.025, 10, 32), new MeshStandardMaterial({ color: DASHBOARD, roughness: 0.7 }))
  wheel.position.set(DRIVER_X, CABIN.sill + 0.12, CABIN.front + 0.75)
  wheel.rotation.x = -0.35
  wheel.castShadow = true
  return wheel
}

import { Group } from 'three'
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
const TRIM = '#2b2d32'
const DASHBOARD = '#23252a'
/** Interior of a parked car, in metres: the person sits at the origin, the windscreen is at -z. */
const CABIN = { halfWidth: 0.95, front: -1.9, back: 1.4, roof: 1.3, sill: 0.55 }
const LENGTH = CABIN.back - CABIN.front
const CENTRE_Z = (CABIN.back + CABIN.front) / 2
const WALL_THICKNESS = 0.06
const GLASS_TOP = CABIN.roof - 0.2

/** A parked car with no driver: the sky shows through the glass, the sun comes in. */
export function createEnvironmentKit(): EnvironmentKit {
  const root = new Group()
  const dome = createSkyDome()
  const sun = createSunLight()
  const ambient = createAmbientLight()
  root.add(
    dome.root,
    ground(ASPHALT, -0.4),
    block([2 * CABIN.halfWidth, 0.04, LENGTH], TRIM, [0, -0.02, CENTRE_Z]),
    ...sideWalls(),
    ...endWalls(),
    block([1.7, 0.32, 0.4], DASHBOARD, [0, 0.8, CABIN.front + 0.45]),
    sun,
    sun.target,
    ambient
  )
  return {
    root,
    update(lighting) {
      placeSkyDome(dome, lighting)
      placeSun(sun, lighting)
      placeAmbient(ambient, lighting)
    }
  }
}

/** Each side: a sill and a roof rail in solid colour, with the window glass between them. */
function sideWalls() {
  const walls = []
  for (const side of [-1, 1]) {
    const x = side * CABIN.halfWidth
    const rotation = side < 0 ? Math.PI / 2 : -Math.PI / 2
    walls.push(
      block([WALL_THICKNESS, CABIN.sill, LENGTH], TRIM, [x, CABIN.sill / 2, CENTRE_Z]),
      block([WALL_THICKNESS, CABIN.roof - GLASS_TOP, LENGTH], TRIM, [x, (CABIN.roof + GLASS_TOP) / 2, CENTRE_Z]),
      glass([LENGTH, GLASS_TOP - CABIN.sill], [x, (GLASS_TOP + CABIN.sill) / 2, CENTRE_Z], [0, rotation, 0])
    )
  }
  return walls
}

function endWalls() {
  const windscreenHeight = GLASS_TOP - CABIN.sill
  return [
    block([2 * CABIN.halfWidth, CABIN.sill, WALL_THICKNESS], TRIM, [0, CABIN.sill / 2, CABIN.front]),
    glass([2 * CABIN.halfWidth, windscreenHeight], [0, (GLASS_TOP + CABIN.sill) / 2, CABIN.front], [0, 0, 0]),
    block([2 * CABIN.halfWidth, CABIN.sill, WALL_THICKNESS], TRIM, [0, CABIN.sill / 2, CABIN.back]),
    glass([2 * CABIN.halfWidth, windscreenHeight], [0, (GLASS_TOP + CABIN.sill) / 2, CABIN.back], [0, Math.PI, 0])
  ]
}

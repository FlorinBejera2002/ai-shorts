import { Group, PointLight } from 'three'
import type { EnvironmentKit } from './environment-kit'
import { block, createAmbientLight, placeAmbient } from './environment-props'

const WALL = '#e4e0d8'
const FLOOR = '#b7b0a4'
const COUNTER = '#6e655b'
const SHELF = '#8a8176'
const GOODS = ['#9aa2a8', '#b8a58c', '#c9bfb0', '#7f8a80'] as const
const SHELF_HEIGHTS = [0.5, 1, 1.5, 2] as const
const SHELF_UNITS = [-2.2, 0, 2.2] as const
/** Ceiling lamps, each lighting the room with the ambient colour of the light source. */
const CEILING_LAMP_HEIGHT = 2.3
const CEILING_LAMP_X = [-1.2, 1.2] as const
const CEILING_LAMP_INTENSITY = 12
const CEILING_LAMP_REACH = 8

/** A shop or a transport interior: back shelves with goods, a counter, and ceiling light. */
export function createEnvironmentKit(): EnvironmentKit {
  const root = new Group()
  const ambient = createAmbientLight()
  const lamps = CEILING_LAMP_X.map((x) => {
    const lamp = new PointLight('#ffffff', 0, CEILING_LAMP_REACH, 2)
    lamp.position.set(x, CEILING_LAMP_HEIGHT, -0.7)
    return lamp
  })
  root.add(
    block([8, 2.5, 0.08], WALL, [0, 1.25, -2.6]),
    block([8, 0.04, 7], FLOOR, [0, -0.02, -0.2]),
    block([2.4, 1, 0.6], COUNTER, [0, 0.5, -0.7]),
    block([2.5, 0.05, 0.7], SHELF, [0, 1.02, -0.7]),
    ambient,
    ...lamps,
    ...SHELF_UNITS.flatMap((x) => shelfUnit(x))
  )
  return {
    root,
    update(lighting) {
      placeAmbient(ambient, lighting)
      for (const lamp of lamps) {
        lamp.color.copy(lighting.ambientColor)
        lamp.intensity = lighting.ambientIntensity * CEILING_LAMP_INTENSITY
      }
    }
  }
}

/** One shelf unit against the back wall, stocked with a few boxes on each shelf. */
function shelfUnit(x: number) {
  const parts = SHELF_HEIGHTS.flatMap((height, row) => {
    const shelf = block([1.8, 0.04, 0.4], SHELF, [x, height, -2.35])
    const goods = [-0.6, -0.2, 0.2, 0.6].map((offset, column) =>
      block([0.25, 0.3, 0.25], GOODS[(row + column) % GOODS.length]!, [x + offset, height + 0.17, -2.35])
    )
    return [shelf, ...goods]
  })
  return [
    block([0.04, 2.1, 0.4], SHELF, [x - 0.9, 1.05, -2.35]),
    block([0.04, 2.1, 0.4], SHELF, [x + 0.9, 1.05, -2.35]),
    ...parts
  ]
}

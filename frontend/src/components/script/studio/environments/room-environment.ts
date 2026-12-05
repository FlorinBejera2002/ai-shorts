import { Group, Mesh, Vector3 } from 'three'
import type { EnvironmentKit } from './environment-kit'
import {
  block,
  brightPanel,
  createAmbientLight,
  createSkyDome,
  createSunLight,
  glass,
  placeAmbient,
  placeSkyDome,
  placeSun
} from './environment-props'

const WALL = '#f2efe9'
/** Pale oak: light enough that the floor does not read as a brown wash. */
const FLOOR = '#d6cec2'
/** Bounce from the light floor and walls: neutral and bright, so the room reads light. */
const ROOM_GROUND_BOUNCE = '#d6d1c8'
/** Light walls and floor bounce more fill than the default, so the shadow side still reads light. */
const ROOM_FILL_BOOST = 1.6
const SKY_BEYOND = '#e8f0f7'
const HALF_WIDTH = 2.6
const HALF_DEPTH = 2.6
const WALL_HEIGHT = 2.5
const WALL_THICKNESS = 0.08
/** The window in the left wall, between z = -1.1 and 0.9 and between 0.85 and 2.05 m high. */
const WINDOW = { front: 0.9, back: -1.1, bottom: 0.85, top: 2.05 }
const WINDOW_CENTRE_HEIGHT = (WINDOW.bottom + WINDOW.top) / 2
/** Light from the window: from its side, a little above the floor, towards the person. */
const WINDOW_DIRECTION = new Vector3(-0.9, 0.5, 0.2).normalize()

/**
 * A room with a window on one side. Walls only: the open top keeps the camera's view clear,
 * and it shows the daylight sky rather than the studio backdrop.
 */
export function createEnvironmentKit(): EnvironmentKit {
  const root = new Group()
  const dome = createSkyDome()
  const sun = createSunLight()
  const ambient = createAmbientLight(ROOM_GROUND_BOUNCE)
  root.add(
    dome.root,
    block([2 * HALF_WIDTH, WALL_HEIGHT, WALL_THICKNESS], WALL, [0, WALL_HEIGHT / 2, -HALF_DEPTH]),
    block([WALL_THICKNESS, WALL_HEIGHT, 2 * HALF_DEPTH], WALL, [HALF_WIDTH, WALL_HEIGHT / 2, 0]),
    ...leftWallWithWindow(),
    block([2 * HALF_WIDTH, 0.04, 2 * HALF_DEPTH], FLOOR, [0, -0.02, 0]),
    brightPanel([6, 3], SKY_BEYOND, [-HALF_WIDTH - 0.4, WINDOW_CENTRE_HEIGHT, -0.1], [0, Math.PI / 2, 0]),
    glass(
      [WINDOW.front - WINDOW.back, WINDOW.top - WINDOW.bottom],
      [-HALF_WIDTH + 0.02, WINDOW_CENTRE_HEIGHT, (WINDOW.front + WINDOW.back) / 2],
      [0, Math.PI / 2, 0]
    ),
    sun,
    sun.target,
    ambient
  )
  return {
    root,
    update(lighting) {
      placeSkyDome(dome, lighting)
      placeSun(sun, lighting, WINDOW_DIRECTION)
      placeAmbient(ambient, lighting, ROOM_FILL_BOOST)
    }
  }
}

/** The left wall around the window opening: a sill, a lintel and the two wall ends beside it. */
function leftWallWithWindow(): Mesh[] {
  const segment = (from: number, to: number, bottom: number, top: number) =>
    block(
      [WALL_THICKNESS, top - bottom, to - from],
      WALL,
      [-HALF_WIDTH, (top + bottom) / 2, (from + to) / 2]
    )
  return [
    segment(-HALF_DEPTH, HALF_DEPTH, 0, WINDOW.bottom),
    segment(-HALF_DEPTH, HALF_DEPTH, WINDOW.top, WALL_HEIGHT),
    segment(-HALF_DEPTH, WINDOW.back, WINDOW.bottom, WINDOW.top),
    segment(WINDOW.front, HALF_DEPTH, WINDOW.bottom, WINDOW.top)
  ]
}

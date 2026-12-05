import { Group, Mesh, MeshBasicMaterial, PointLight, SphereGeometry } from 'three'
import type { EnvironmentKit } from './environment-kit'
import {
  block,
  createAmbientLight,
  createSkyDome,
  ground,
  placeAmbient,
  placeSkyDome
} from './environment-props'
import type { EnvironmentLighting } from './environment-lighting'
import { facadeWindows, lightPool, radialGlowTexture } from './set-glow'

const ASPHALT = '#1b1e24'
const FACADE = '#1d2028'
const POLE = '#15171c'
/** The ground bounce of the night: cool and dark, so no warm wash reaches the walls. */
const NIGHT_GROUND_BOUNCE = '#1a2132'
const LIT_WINDOW = '#f0b56a'
const DARK_WINDOW = '#1a2130'
const LAMP_HEIGHT = 4.1
const LAMP_INTENSITY = 5
const LAMP_REACH = 9
const POOL_RADIUS = 2.6
const POOL_TINT = '#ffb866'
/** Up to four street lamps, the most the coach lights a night set with. */
const LAMPS: readonly [number, number][] = [
  [-2.2, -1.4],
  [2.3, -2],
  [-2.5, -4.6],
  [2.6, -5.4]
]

type Lamp = { light: PointLight; glow: MeshBasicMaterial }

/** A street at night: dark facades with a few lit windows, asphalt, and warm lamp pools. */
export function createEnvironmentKit(): EnvironmentKit {
  const root = new Group()
  const dome = createSkyDome()
  const ambient = createAmbientLight(NIGHT_GROUND_BOUNCE)
  const lamps = LAMPS.map(([x, z]) => addLamp(root, x, z))
  const poolTexture = radialGlowTexture()
  root.add(
    dome.root,
    ground(ASPHALT),
    ambient,
    block([14, 12, 1], FACADE, [0, 6, -7]),
    block([1, 12, 18], FACADE, [-6, 6, -3]),
    block([1, 12, 18], FACADE, [6, 6, -3]),
    facade([0, 6, -6.45], 0, 10, 5),
    facade([-5.45, 6, -3], Math.PI / 2, 14, 6),
    facade([5.45, 6, -3], -Math.PI / 2, 14, 6),
    ...LAMPS.map(([x, z]) => lightPool(poolTexture, POOL_TINT, POOL_RADIUS, [x, z]))
  )
  return {
    root,
    update(lighting: EnvironmentLighting) {
      placeSkyDome(dome, lighting)
      placeAmbient(ambient, lighting)
      for (const { light, glow: head } of lamps) {
        light.color.copy(lighting.lampColor)
        head.color.copy(lighting.lampColor)
      }
    }
  }
}

/** One street facade of 7 m high window rows, with the street's lit and dark pane colours. */
function facade(centre: [number, number, number], rotationY: number, width: number, columns: number) {
  return facadeWindows({
    centre,
    rotationY,
    width,
    height: 7,
    columns,
    rows: 3,
    lit: litWindow,
    litColour: LIT_WINDOW,
    darkColour: DARK_WINDOW
  })
}

/** Every third pane in a staggered pattern glows, so the facades look lived in without a regular grid. */
function litWindow(column: number, row: number): boolean {
  return (column * 2 + row) % 3 === 0
}

function addLamp(root: Group, x: number, z: number): Lamp {
  const glow = new MeshBasicMaterial({ color: '#ffffff' })
  const head = new Mesh(new SphereGeometry(0.1, 16, 12), glow)
  head.position.set(x, LAMP_HEIGHT, z)
  const light = new PointLight('#ffffff', LAMP_INTENSITY, LAMP_REACH, 2)
  light.position.set(x, LAMP_HEIGHT - 0.1, z)
  root.add(block([0.08, LAMP_HEIGHT, 0.08], POLE, [x, LAMP_HEIGHT / 2, z]), head, light)
  return { light, glow }
}

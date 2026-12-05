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

const ASPHALT = '#1b1e24'
const FACADE = '#1d2028'
const POLE = '#15171c'
const LAMP_HEIGHT = 4.1
const LAMP_INTENSITY = 40
const LAMP_REACH = 12
/** Up to four street lamps, the most the coach lights a night set with. */
const LAMPS: readonly [number, number][] = [
  [-2.2, -1.4],
  [2.3, -2],
  [-2.5, -4.6],
  [2.6, -5.4]
]

type Lamp = { light: PointLight; glow: MeshBasicMaterial }

/** A street at night: dark facades, asphalt, and lamps that are the only real light. */
export function createEnvironmentKit(): EnvironmentKit {
  const root = new Group()
  const dome = createSkyDome()
  const ambient = createAmbientLight()
  const lamps = LAMPS.map(([x, z]) => addLamp(root, x, z))
  root.add(
    dome.root,
    ground(ASPHALT),
    ambient,
    block([14, 12, 1], FACADE, [0, 6, -7]),
    block([1, 12, 18], FACADE, [-6, 6, -3]),
    block([1, 12, 18], FACADE, [6, 6, -3])
  )
  return {
    root,
    update(lighting) {
      placeSkyDome(dome, lighting)
      placeAmbient(ambient, lighting)
      for (const { light, glow } of lamps) {
        light.color.copy(lighting.ambientColor)
        glow.color.copy(lighting.ambientColor)
      }
    }
  }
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

import { Group } from 'three'
import type { EnvironmentKit } from './environment-kit'
import {
  createAmbientLight,
  createSkyDome,
  createSunLight,
  ground,
  placeAmbient,
  placeSkyDome,
  placeSun
} from './environment-props'

const GROUND_COLOUR = '#8d8b80'

/** Open ground under the sky: the sun, its sky model, and the sky light. */
export function createEnvironmentKit(): EnvironmentKit {
  const root = new Group()
  const dome = createSkyDome()
  const sun = createSunLight()
  const ambient = createAmbientLight()
  root.add(dome.root, ground(GROUND_COLOUR), sun, sun.target, ambient)
  return {
    root,
    update(lighting) {
      placeSkyDome(dome, lighting)
      placeSun(sun, lighting)
      placeAmbient(ambient, lighting)
    }
  }
}

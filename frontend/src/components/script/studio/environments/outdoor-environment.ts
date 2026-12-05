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

/** Muted grass and earth: green enough to read as open ground, not a brown wash under warm light. */
const GROUND_COLOUR = '#9ca77a'
/** Bounce from the grass, which keeps the shadows green-grey rather than brown. */
const GRASS_BOUNCE = '#aab69c'

/** Open ground under the sky: the sun, its sky model, and the sky light. */
export function createEnvironmentKit(): EnvironmentKit {
  const root = new Group()
  const dome = createSkyDome()
  const sun = createSunLight()
  const ambient = createAmbientLight(GRASS_BOUNCE)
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

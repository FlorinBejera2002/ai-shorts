import {
  BackSide,
  BoxGeometry,
  DirectionalLight,
  DoubleSide,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry
} from 'three'
import { Sky } from 'three/addons/objects/Sky.js'
import type { EnvironmentLighting } from './environment-lighting'

type Vec3 = [number, number, number]

/** Distance from the person to the sun's light, in metres. Only the direction matters. */
const SUN_DISTANCE = 20
const SHADOW_MAP_SIZE = 1024
/** Half the width of the sun's shadow area around the person, in metres. */
const SHADOW_REACH = 4
const GROUND_SIZE = 400
const DOME_RADIUS = 250
/** The default bounce from the ground, which fills the shadows of a set that does not choose its own. */
const DEFAULT_GROUND_BOUNCE = '#6f675e'

/** A solid block that casts and takes shadows. */
export function block(size: Vec3, colour: string, position: Vec3): Mesh {
  const mesh = new Mesh(new BoxGeometry(...size), new MeshStandardMaterial({ color: colour, roughness: 0.9 }))
  mesh.position.set(...position)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

/** A flat panel of matt colour that takes shadows and casts none, such as a wall seen from the front. */
export function panel(size: [number, number], colour: string, position: Vec3, rotation: Vec3): Mesh {
  const mesh = new Mesh(
    new PlaneGeometry(...size),
    new MeshStandardMaterial({ color: colour, roughness: 0.95, side: DoubleSide })
  )
  mesh.position.set(...position)
  mesh.rotation.set(...rotation)
  mesh.receiveShadow = true
  return mesh
}

/** The ground the set stands on. */
export function ground(colour: string, height = 0): Mesh {
  return panel([GROUND_SIZE, GROUND_SIZE], colour, [0, height, 0], [-Math.PI / 2, 0, 0])
}

/** A bright unlit surface, such as the sky seen through a window. It casts no shadow. */
export function brightPanel(size: [number, number], colour: string, position: Vec3, rotation: Vec3): Mesh {
  const mesh = new Mesh(
    new PlaneGeometry(...size),
    new MeshBasicMaterial({ color: colour, side: DoubleSide })
  )
  mesh.position.set(...position)
  mesh.rotation.set(...rotation)
  return mesh
}

/** Window glass: lets the light and the view through, with a faint tint. */
export function glass(size: [number, number], position: Vec3, rotation: Vec3): Mesh {
  const mesh = new Mesh(
    new PlaneGeometry(...size),
    new MeshBasicMaterial({
      color: '#dfeaf3',
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      side: DoubleSide
    })
  )
  mesh.position.set(...position)
  mesh.rotation.set(...rotation)
  mesh.renderOrder = 1
  return mesh
}

/** The sun, with a soft shadow map covering the person's area. Its direction is set by placeSun. */
export function createSunLight(): DirectionalLight {
  const sun = new DirectionalLight()
  sun.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE)
  sun.shadow.radius = 4
  sun.shadow.blurSamples = 12
  sun.shadow.bias = -0.0005
  sun.shadow.normalBias = 0.02
  const shadowCamera = sun.shadow.camera
  shadowCamera.left = -SHADOW_REACH
  shadowCamera.right = SHADOW_REACH
  shadowCamera.top = SHADOW_REACH
  shadowCamera.bottom = -SHADOW_REACH
  shadowCamera.near = 1
  shadowCamera.far = SUN_DISTANCE * 2
  shadowCamera.updateProjectionMatrix()
  return sun
}

export function placeSun(sun: DirectionalLight, lighting: EnvironmentLighting, direction = lighting.sunDirection) {
  sun.position.copy(direction).multiplyScalar(SUN_DISTANCE)
  sun.color.copy(lighting.sunColor)
  sun.intensity = lighting.sunIntensity
  sun.castShadow = lighting.castsShadows
}

/**
 * The sky and bounce light that fill the set where the sun does not reach. The ground
 * colour is the bounce from the set's floor and walls, so a set picks its own.
 */
export function createAmbientLight(groundBounce: string = DEFAULT_GROUND_BOUNCE): HemisphereLight {
  return new HemisphereLight('#ffffff', groundBounce, 0)
}

/** Sets the fill from the lighting; a set that bounces more light than most passes a boost. */
export function placeAmbient(light: HemisphereLight, lighting: EnvironmentLighting, boost = 1) {
  light.color.copy(lighting.ambientColor)
  light.intensity = lighting.ambientIntensity * boost
}

/** The sky around the set: the sky model, or a flat dome for overcast and night. */
export type SkyDome = { root: Group; sky: Sky; flat: Mesh }

export function createSkyDome(): SkyDome {
  const root = new Group()
  const sky = new Sky()
  sky.scale.setScalar(DOME_RADIUS)
  const flat = new Mesh(
    new SphereGeometry(DOME_RADIUS, 32, 16),
    new MeshBasicMaterial({ side: BackSide, depthWrite: false })
  )
  // Drawn first, so every object of the set sits in front of the sky.
  sky.renderOrder = -1
  flat.renderOrder = -1
  root.add(sky, flat)
  return { root, sky, flat }
}

export function placeSkyDome(dome: SkyDome, lighting: EnvironmentLighting) {
  const { sky, flat } = dome
  const flatColour = lighting.flatSky
  sky.visible = flatColour === null
  flat.visible = flatColour !== null
  if (flatColour) {
    const material = flat.material as MeshBasicMaterial
    material.color.copy(flatColour)
    return
  }
  sky.material.uniforms.sunPosition!.value.copy(lighting.sunDirection)
  sky.material.uniforms.turbidity!.value = lighting.turbidity
}

import {
  DirectionalLight,
  LineSegments,
  Mesh,
  type Material,
  type Object3D,
  PointLight,
  Texture
} from 'three'
import type { CoachEnvironmentKind } from '@/lib/coach-environment'
import type { EnvironmentLighting } from './environment-lighting'

/** A procedural set for one kind of place. The person stands at the origin, the lens looks along +z. */
export type EnvironmentKit = {
  root: Object3D
  /**
   * The set is built around the shot rather than the viewer: its -z faces the lens in
   * every view, as a car's dashboard faces its passenger. Other sets turn their open side to the viewer.
   */
  facesLens?: boolean
  /** Hides all but the cabin round the person, when a photo of the place is drawn behind them. Absent for sets without one. */
  showCabinOnly?(cabinOnly: boolean): void
  /** Hides the set's sky, ground and lights, leaving a vehicle standing in a photo of its street. Absent for sets without one. */
  showVehicleOnly?(vehicleOnly: boolean): void
  update(lighting: EnvironmentLighting): void
}

export type EnvironmentKitModule = {
  createEnvironmentKit: () => EnvironmentKit
}

/** Every set but the studio, which keeps its own lights and backdrop. */
export type SetKind = Exclude<CoachEnvironmentKind, 'studio'>

/** One dynamic import per set, so each kit loads only when its place is shown. */
const KIT_MODULES: Record<SetKind, () => Promise<EnvironmentKitModule>> = {
  outdoor: () => import('./outdoor-environment'),
  night_street: () => import('./night-street-environment'),
  room: () => import('./room-environment'),
  car_parked: () => import('./car-environment'),
  public_interior: () => import('./public-interior-environment')
}

export async function loadEnvironmentKit(kind: SetKind): Promise<EnvironmentKit> {
  const { createEnvironmentKit } = await KIT_MODULES[kind]()
  return createEnvironmentKit()
}

/** Frees the geometry, materials, textures and shadow maps of a set. Shared studio parts are never inside it. */
export function disposeEnvironmentKit(root: Object3D) {
  root.traverse((object) => {
    if (object instanceof Mesh || object instanceof LineSegments) {
      object.geometry.dispose()
      for (const material of materialsOf(object)) disposeMaterial(material)
    }
    if (object instanceof DirectionalLight || object instanceof PointLight) object.shadow.map?.dispose()
  })
}

function materialsOf(object: Mesh | LineSegments): Material[] {
  return Array.isArray(object.material) ? object.material : [object.material]
}

function disposeMaterial(material: Material) {
  for (const value of Object.values(material)) {
    if (value instanceof Texture) value.dispose()
  }
  material.dispose()
}

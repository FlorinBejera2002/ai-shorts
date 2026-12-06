import type { Vec3 } from '@/lib/camera-visualization'
import { Vector3 } from 'three'

/** The scene model looks along +z; three.js looks along -z. */
export function toStudio({ x, y, z }: Vec3): Vector3 {
  return new Vector3(x, y, -z)
}

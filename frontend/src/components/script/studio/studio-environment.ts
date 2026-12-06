import { Group, Vector3 } from 'three'
import type { CoachEnvironmentKind } from '@/lib/coach-environment'
import {
  type EnvironmentKit,
  type SetKind,
  disposeEnvironmentKit,
  loadEnvironmentKit
} from './environments/environment-kit'
import type { EnvironmentLighting } from './environments/environment-lighting'

/**
 * The set of the place being filmed, one at a time. Views of the studio draw
 * without it: the renderer shows the set's root only for the views that need it.
 * Requests run one after another, so the last one requested is the one shown.
 */
/** Corners of the footprint's circle that the director's view must keep in shot. */
const FRAME_SIDES = 8

export class StudioEnvironment {
  readonly root = new Group()
  /** The set on the scene, once it has loaded. */
  private kind: SetKind | undefined
  private kit: EnvironmentKit | undefined
  private queue: Promise<void> = Promise.resolve()

  request(kind: SetKind): Promise<void> {
    const swap = this.queue.then(() => this.swap(kind))
    // A failed load must not block the requests after it.
    this.queue = swap.catch(() => undefined)
    return swap
  }

  holds(kind: CoachEnvironmentKind): boolean {
    return this.kind === kind
  }

  show(visible: boolean) {
    this.root.visible = visible
  }

  /** Hides the set's own meshes and lights while a photo of the place is shown; the crowd stays on the ground. */
  showKit(visible: boolean) {
    if (this.kit) this.kit.root.visible = visible
  }

  /**
   * Points on the set's footprint round the person, which the director's view keeps in shot. The footprint is a
   * cylinder, so it holds whichever way a vehicle is turned. Empty for sets without one.
   */
  framePoints(person: Vector3): Vector3[] {
    const framing = this.kit?.framing
    if (!framing) return []
    const points: Vector3[] = []
    for (let side = 0; side < FRAME_SIDES; side++) {
      const angle = (side / FRAME_SIDES) * Math.PI * 2
      const x = person.x + Math.cos(angle) * framing.radius
      const z = person.z + Math.sin(angle) * framing.radius
      points.push(new Vector3(x, 0, z), new Vector3(x, framing.height, z))
    }
    return points
  }

  update(lighting: EnvironmentLighting) {
    this.kit?.update(lighting)
  }

  /**
   * Puts the set around the person, with its open side turned towards the viewer. A set
   * that faces the lens turns its -z to the lens instead, whichever view draws it.
   */
  place(person: Vector3, viewer: Vector3, lens: Vector3) {
    this.root.position.set(person.x, 0, person.z)
    this.root.rotation.y = Math.atan2(viewer.x - person.x, viewer.z - person.z)
    if (this.kit?.facesLens) {
      this.kit.root.rotation.y = Math.atan2(lens.x - person.x, lens.z - person.z) + Math.PI - this.root.rotation.y
    }
  }

  private async swap(kind: SetKind) {
    if (kind === this.kind) return
    const next = await loadEnvironmentKit(kind)
    this.clear()
    this.kit = next
    this.root.add(next.root)
    this.kind = kind
  }

  private clear() {
    this.kind = undefined
    if (!this.kit) return
    this.root.remove(this.kit.root)
    disposeEnvironmentKit(this.kit.root)
    this.kit = undefined
  }
}

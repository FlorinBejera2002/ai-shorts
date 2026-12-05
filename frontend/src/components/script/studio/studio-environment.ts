import { Group, type Vector3 } from 'three'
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

  update(lighting: EnvironmentLighting) {
    this.kit?.update(lighting)
  }

  /** Puts the set around the person, with its open side turned towards the viewer. */
  place(person: Vector3, viewer: Vector3) {
    this.root.position.set(person.x, 0, person.z)
    this.root.rotation.y = Math.atan2(viewer.x - person.x, viewer.z - person.z)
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

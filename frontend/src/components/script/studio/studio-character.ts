import type { Presenter, SubjectPose } from '@/lib/filming-setup'
import anaModel from '@/assets/characters/ana.glb?url'
import raduModel from '@/assets/characters/radu.glb?url'
import {
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  Plane,
  PropertyBinding,
  Quaternion,
  Vector3
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { SEATED_HIP_HEIGHT_M } from '@/lib/coach-place'
import { createProduct } from './studio-props'

const MODELS: Record<Presenter, string> = { ana: anaModel, radu: raduModel }
const RIGHT = new Vector3(1, 0, 0)
const UP = new Vector3(0, 1, 0)

type PoseValue = { target: Object3D; property: 'quaternion' | 'position'; values: ArrayLike<number> }

/** Ana or Radu: 1.58 m to the eyes, standing at the origin and facing +z. */
export class StudioCharacter {
  readonly root: Object3D
  private readonly poses = new Map<string, PoseValue[]>()
  private readonly product: Object3D
  /** Whether the presenter sits on a seat, whose cushion lies at the hips. */
  private seated = false

  private constructor(root: Object3D) {
    this.root = root
    this.product = createProduct()
    this.node('Product').add(this.product)
  }

  /**
   * Seats the presenter on a photographed seat, with the hips on its cushion, and hides the body below
   * the cushion, as the seat and the car's body hide the legs. Off the seat the body stands on the floor.
   */
  seatOn(seated: boolean) {
    if (seated === this.seated) return
    this.seated = seated
    const clipping = seated ? [new Plane(UP.clone(), -SEATED_HIP_HEIGHT_M)] : []
    this.root.traverse((object) => {
      if (!(object instanceof Mesh)) return
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        material.clippingPlanes = clipping
        material.needsUpdate = true
      }
    })
  }

  /** Stands the presenter at the position, lifted by `lift` metres. */
  place(position: Vector3, lift: number) {
    this.root.position.copy(position).setY(lift)
  }

  static async load(presenter: Presenter) {
    const { scene, animations } = await new GLTFLoader().loadAsync(MODELS[presenter])
    const character = new StudioCharacter(scene)
    scene.traverse((object) => {
      if (!(object instanceof Mesh)) return
      object.castShadow = true
      object.receiveShadow = true
      // The posed arms leave the bounds measured on the resting model.
      object.frustumCulled = false
      if (object.material instanceof MeshStandardMaterial && object.material.map) {
        object.material.map.anisotropy = 8
      }
    })
    // Each clip of the model holds one pose of the filming shots.
    for (const clip of animations) {
      character.poses.set(
        clip.name,
        clip.tracks.map((track) => {
          const { nodeName, propertyName } = PropertyBinding.parseTrackName(track.name)
          return {
            target: character.node(nodeName),
            property: propertyName === 'position' ? 'position' : 'quaternion',
            values: track.values
          }
        })
      )
    }
    return character
  }

  /** Takes the pose of a shot; `seconds` adds the small moves of someone speaking. */
  pose(pose: SubjectPose, seconds: number) {
    for (const { target, property, values } of this.poses.get(pose) ?? []) {
      target[property].fromArray(values)
    }
    this.product.visible = pose === 'hold' || pose === 'table'
    this.root.updateMatrixWorld(true)
    if (seconds <= 0) return

    const sway = (speed: number, degrees: number) =>
      MathUtils.degToRad(Math.sin(seconds * speed) * degrees)
    if (pose === 'talk') {
      this.turn('L_Forearm', RIGHT, sway(2.3, 7))
      this.turn('R_Forearm', RIGHT, sway(1.7, 6))
    }
    this.turn('Head', UP, sway(0.9, 4))
    this.turn('Head', RIGHT, sway(2.1, 2))
  }

  private node(name: string) {
    const node = this.root.getObjectByName(name)
    if (!node) throw new Error(`The character has no ${name}`)
    return node
  }

  private turn(name: string, axis: Vector3, angle: number) {
    const bone = this.node(name)
    const parent = bone.parent!.getWorldQuaternion(new Quaternion())
    const turn = new Quaternion().setFromAxisAngle(axis, angle)
    bone.quaternion.premultiply(parent.clone().invert().multiply(turn).multiply(parent))
    bone.updateMatrixWorld(true)
  }
}

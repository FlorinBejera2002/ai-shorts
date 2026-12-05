import type { NormalizedCameraScene } from '@/lib/camera-visualization'
import { rigSupportOf } from '@/lib/camera-rig'
import type { Rig } from '@/lib/shoot'
import {
  AdditiveBlending,
  BackSide,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  FrontSide,
  Group,
  MathUtils,
  Mesh,
  OrthographicCamera,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  PlaneGeometry,
  SRGBColorSpace,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { dark, part, rod } from './studio-props'

/*
 * Filming equipment as it stands on a set: the recording device on its tripod
 * or boom, and the softbox on its light stand.
 */

const metal = new MeshStandardMaterial({ color: '#202226', metalness: 0.7, roughness: 0.34 })
const alloy = new MeshStandardMaterial({ color: '#8a9099', metalness: 0.9, roughness: 0.3 })
const rubber = new MeshStandardMaterial({ color: '#0d0d0e', roughness: 0.92 })
const glass = new MeshStandardMaterial({ color: '#05070b', roughness: 0.08 })
const screen = new MeshBasicMaterial({ color: '#8e9bb0' })
const fabric = new MeshStandardMaterial({ color: '#1d1e22', roughness: 0.82, side: FrontSide })
/** The silver inside of the shell, lit by the flash it reflects. */
const lining = new MeshStandardMaterial({
  color: '#c9ced6',
  metalness: 0.55,
  roughness: 0.4,
  emissive: '#fff1e2',
  emissiveIntensity: 0.45,
  side: BackSide
})
let diffuserMaterial: MeshBasicMaterial | undefined
let haloMaterial: SpriteMaterial | undefined
/** Brighter than white, so the front reads as a light source once tone mapped. */
const DIFFUSER_GLOW = new Color(1.3, 1.26, 1.2)

export const OCTABOX = { radius: 0.45, depth: 0.38, ring: 0.075 }
/** Where a presenter holds a selfie stick, and how far the arm reaches out, in metres. */
const SELFIE_HAND_HEIGHT_M = 1.2
const SELFIE_ARM_M = 0.55
/** The height of a presenter's chest, where a chest mount is strapped. */
const CHEST_HEIGHT_M = 1.2
/** Legs open in a fixed direction, so the same shot always looks the same. */
const LEG_TURN = 0.5

/** Where the recording device stands, what it looks along, and who is filmed; the rig says what holds it. */
export type RigPlacement = {
  /** The lens, in the set's three.js frame. */
  position: Vector3
  forward: Vector3
  /** The person filmed, at floor level. */
  subject: Vector3
  /** The scene's rig. Absent for a scene without a shoot plan, which keeps the tripod. */
  rig?: Rig
}

/** The recording device, looking along +z, on the support it needs. */
export function createRig({ device, frameAspect }: NormalizedCameraScene, placement: RigPlacement) {
  const rig = new Group()
  const head = new Group()
  const body = createDevice(device)
  if (frameAspect < 1 && device !== 'webcam') body.rotation.z = Math.PI / 2
  head.add(body)
  head.position.copy(placement.position)
  head.lookAt(placement.position.clone().add(placement.forward))
  rig.add(head, createSupport(placement))
  return rig
}

/** The stand, hold or mount that carries the device for the scene's rig. */
function createSupport(placement: RigPlacement): Object3D {
  const { position, forward, subject, rig } = placement
  switch (rigSupportOf(rig)) {
    case 'stand':
      // A camera above a table hangs from a boom, beside the frame it films.
      return forward.y < -0.7 ? createBoom(position) : createTripod(position, forward)
    case 'hand':
      return createHandGrip(position)
    case 'gimbal':
      return createGimbal(position)
    case 'slider':
      return createSlider(position, forward)
    case 'selfie_stick':
      return createSelfieStick(position, subject)
    case 'chest_mount':
      return createChestMount(position, subject)
    case 'car_mount':
      return createCarMount(position, forward)
  }
}

/** A phone held in one hand: a grip runs down from the device to the hand. */
function createHandGrip(position: Vector3): Group {
  return createGrip(position.clone().setY(position.y - 0.03))
}

/** A slider: a rail on a flat base on the floor, with the device on a carriage above it. */
function createSlider(position: Vector3, forward: Vector3): Group {
  const slider = new Group()
  const along = forward.clone().setY(0).normalize()
  const carriage = position.clone().setY(position.y - 0.1)
  const base = part(new RoundedBoxGeometry(0.5, 0.02, 0.12, 3, 0.006), metal, [position.x, 0.01, position.z])
  base.rotation.y = Math.atan2(along.x, along.z)
  slider.add(
    base,
    rod(new Vector3(position.x, 0.02, position.z), carriage, 0.02, metal),
    rod(carriage.clone().addScaledVector(along, -0.25), carriage.clone().addScaledVector(along, 0.25), 0.012, alloy),
    part(new RoundedBoxGeometry(0.07, 0.05, 0.07, 3, 0.008), metal, [carriage.x, carriage.y, carriage.z])
  )
  return slider
}

/** A small gimbal under the phone, held by its handle. */
function createGimbal(position: Vector3): Group {
  const gimbal = new Group()
  const base = position.clone().setY(position.y - 0.07)
  gimbal.add(
    part(new RoundedBoxGeometry(0.05, 0.09, 0.04, 3, 0.012), metal, [base.x, base.y, base.z]),
    createGrip(base.clone().setY(base.y - 0.05))
  )
  return gimbal
}

/** A handle from `top` down to a hand, with the hand at its end. */
function createGrip(top: Vector3): Group {
  const grip = new Group()
  const bottom = top.clone().setY(top.y - 0.12)
  grip.add(
    rod(top, bottom, 0.018, rubber),
    part(new SphereGeometry(0.026, 16, 12), rubber, [bottom.x, bottom.y, bottom.z])
  )
  return grip
}

/** A selfie stick: the presenter holds it out, with the phone at the far end. */
function createSelfieStick(position: Vector3, subject: Vector3): Group {
  const stick = new Group()
  const chest = subject.clone().setY(SELFIE_HAND_HEIGHT_M)
  const toLens = position.clone().sub(chest)
  // The hand sits up to an arm's length from the chest, towards the lens.
  const hand = chest.clone().addScaledVector(toLens.clone().normalize(), Math.min(SELFIE_ARM_M, toLens.length()))
  stick.add(
    rod(hand, position, 0.008, metal),
    part(new SphereGeometry(0.03, 16, 12), rubber, [hand.x, hand.y, hand.z])
  )
  return stick
}

/** A phone on a strap plate on the presenter's chest, its arm reaching the lens. */
function createChestMount(position: Vector3, subject: Vector3): Group {
  const mount = new Group()
  const chest = subject.clone().setY(CHEST_HEIGHT_M)
  const plate = chest.clone().addScaledVector(position.clone().sub(chest).normalize(), 0.12)
  const pad = part(new RoundedBoxGeometry(0.12, 0.1, 0.02, 3, 0.008), rubber, [plate.x, plate.y, plate.z])
  pad.lookAt(position)
  mount.add(pad, rod(plate, position, 0.008, metal))
  return mount
}

/** A phone on a dashboard mount: a suction base below it and a short arm to the phone. */
function createCarMount(position: Vector3, forward: Vector3): Group {
  const mount = new Group()
  const base = position.clone().setY(position.y - 0.16).addScaledVector(forward, -0.05)
  const suction = part(new CylinderGeometry(0.035, 0.035, 0.01, 24), rubber, [base.x, base.y, base.z])
  mount.add(suction, rod(base, position, 0.009, metal))
  return mount
}

/** Devices lie in landscape; the lens sits at the origin. */
function createDevice(device: NormalizedCameraScene['device']) {
  const body = new Group()
  const lens = (radius: number, length: number, z: number, x = 0, y = 0) => {
    const barrel = part(new CylinderGeometry(radius, radius, length, 32), dark, [x, y, z])
    const front = part(new CylinderGeometry(radius * 0.8, radius * 0.8, 0.002, 32), glass, [
      x,
      y,
      z + length / 2
    ])
    barrel.rotation.x = Math.PI / 2
    front.rotation.x = Math.PI / 2
    body.add(barrel, front)
  }
  const back = (width: number, height: number, z: number) => {
    const display = part(new PlaneGeometry(width, height), screen, [0, 0, z])
    display.rotation.y = Math.PI
    body.add(display)
  }
  switch (device) {
    case 'camera':
      body.add(
        part(new RoundedBoxGeometry(0.135, 0.09, 0.06, 4, 0.012), dark, [0, 0, -0.09]),
        part(new RoundedBoxGeometry(0.05, 0.03, 0.05, 4, 0.008), dark, [0, 0.055, -0.09]),
        part(new RoundedBoxGeometry(0.03, 0.08, 0.035, 4, 0.01), dark, [0.06, -0.004, -0.062])
      )
      lens(0.035, 0.07, -0.03)
      back(0.075, 0.05, -0.1205)
      break
    case 'webcam':
      body.add(part(new RoundedBoxGeometry(0.1, 0.028, 0.024, 4, 0.01), dark, [0, 0, -0.016]))
      lens(0.01, 0.006, -0.003)
      break
    case 'action':
      body.add(part(new RoundedBoxGeometry(0.071, 0.05, 0.034, 4, 0.006), dark, [0, 0, -0.02]))
      lens(0.013, 0.008, -0.002, 0.018, 0.008)
      back(0.055, 0.036, -0.0375)
      break
    case 'pocket':
      body.add(part(new RoundedBoxGeometry(0.04, 0.034, 0.034, 4, 0.01), dark, [0, 0, -0.02]))
      lens(0.013, 0.008, -0.002)
      break
    default:
      body.add(part(new RoundedBoxGeometry(0.152, 0.074, 0.009, 5, 0.0044), dark, [0, 0, -0.006]))
      lens(0.007, 0.004, -0.001, 0.06, 0.02)
      lens(0.007, 0.004, -0.001, 0.043, 0.02)
      lens(0.007, 0.004, -0.001, 0.0515, 0.003)
      back(0.146, 0.068, -0.0107)
      body.add(createPhoneClamp())
  }
  return body
}

/** A spring clamp across the phone's width, with its bar behind the phone. */
function createPhoneClamp() {
  const clamp = new Group()
  for (const side of [-1, 1]) {
    clamp.add(part(new RoundedBoxGeometry(0.05, 0.012, 0.024, 3, 0.004), metal, [-0.01, side * 0.043, -0.006]))
  }
  clamp.add(part(new RoundedBoxGeometry(0.028, 0.098, 0.01, 3, 0.004), metal, [-0.01, 0, 0.004]))
  return clamp
}

/** A photo tripod: three telescopic legs, a centre column and a ball head. */
function createTripod(position: Vector3, forward: Vector3) {
  const tripod = new Group()
  const flat = forward.clone().setY(0).normalize()
  const top = position.clone().addScaledVector(flat, -0.035).setY(position.y - 0.065)
  const hub = top.clone().setY(Math.max(0.12, top.y * 0.8))
  const reach = Math.min(0.48, hub.y * 0.42)
  tripod.add(
    ...createLegs(hub, reach, { braces: false }),
    part(new CylinderGeometry(0.034, 0.03, 0.05, 24), metal, [hub.x, hub.y, hub.z]),
    rod(hub.clone().setY(Math.max(0.05, hub.y - 0.16)), top, 0.011, alloy),
    part(new CylinderGeometry(0.022, 0.026, 0.03, 24), metal, [top.x, top.y + 0.008, top.z]),
    part(new SphereGeometry(0.018, 24, 16), alloy, [top.x, top.y + 0.035, top.z]),
    rod(top.clone().setY(top.y + 0.035), position, 0.007, metal),
    // Pan handle, reaching back towards the person filming.
    rod(
      top.clone().setY(top.y + 0.03),
      top.clone().addScaledVector(flat, -0.2).add(new Vector3(0.06, 0.02, 0)),
      0.006,
      rubber
    )
  )
  return tripod
}

/** A light stand with a boom arm, a counterweight and the device hanging below. */
function createBoom(position: Vector3) {
  const boom = new Group()
  const column = new Vector3(position.x + 0.85, position.y + 0.03, position.z)
  const hub = column.clone().setY(0.62)
  const arm = position.clone().setY(column.y)
  const tail = column.clone().add(new Vector3(0.38, 0, 0))
  boom.add(
    ...createLegs(hub, 0.5, { braces: true }),
    ...createColumn(hub, column),
    part(new SphereGeometry(0.03, 24, 16), metal, [column.x, column.y, column.z]),
    rod(tail, arm, 0.012, alloy),
    rod(tail.clone().add(new Vector3(-0.04, 0, 0)), tail.clone().add(new Vector3(0.06, 0, 0)), 0.04, metal),
    rod(arm, position, 0.007, metal)
  )
  return boom
}

/** A softbox: octagonal diffuser, ribbed shell, speed ring and flash head on a stand. */
export function createSoftbox(position: Vector3, target: Vector3) {
  const softbox = new Group()
  const head = new Group()
  const { radius, depth, ring } = OCTABOX
  // The cylinder's first edge points up after turning; the diffuser follows it.
  const shell = new CylinderGeometry(ring, radius, depth, 8, 1, true)
  shell.rotateX(-Math.PI / 2)
  shell.translate(0, 0, -depth / 2)
  const rim = new CylinderGeometry(radius, radius, 0.035, 8, 1, true)
  rim.rotateX(-Math.PI / 2)
  head.add(
    new Mesh(new CircleGeometry(radius * 0.985, 8, Math.PI / 2), diffuserFace()),
    new Mesh(shell, fabric),
    new Mesh(shell, lining),
    new Mesh(rim, fabric),
    new Mesh(rim, lining),
    createHalo(radius)
  )
  for (let edge = 0; edge < 8; edge += 1) {
    const angle = Math.PI / 2 + (edge * Math.PI) / 4
    const corner = (size: number, z: number) =>
      new Vector3(Math.cos(angle) * size, Math.sin(angle) * size, z)
    head.add(rod(corner(ring * 1.03, -depth), corner(radius * 1.01, -0.004), 0.003, alloy))
  }
  const flash = part(new CylinderGeometry(0.062, 0.062, 0.22, 32), metal, [0, 0, -depth - 0.13])
  const speedRing = part(new CylinderGeometry(0.088, 0.088, 0.03, 32), alloy, [0, 0, -depth - 0.012])
  flash.rotation.x = Math.PI / 2
  speedRing.rotation.x = Math.PI / 2
  const display = part(new PlaneGeometry(0.05, 0.034), screen, [0, 0, -depth - 0.241])
  display.rotation.y = Math.PI
  head.add(flash, speedRing, display)
  head.position.copy(position)
  head.lookAt(target)
  head.updateMatrixWorld()

  // The bracket holds the flash from below; the stand rises to meet it.
  const mount = head.localToWorld(new Vector3(0, -0.075, -depth - 0.12))
  const spigot = mount.clone().setY(mount.y - 0.08)
  const hub = spigot.clone().setY(Math.min(0.62, spigot.y * 0.4))
  softbox.add(
    head,
    rod(spigot, mount, 0.012, metal),
    part(new SphereGeometry(0.024, 24, 16), metal, [spigot.x, spigot.y, spigot.z]),
    ...createLegs(hub, 0.5, { braces: true }),
    ...createColumn(hub, spigot)
  )
  // The light shines from the diffuser, so its own parts cast no shadow on it.
  head.traverse((child) => {
    child.castShadow = false
  })
  return softbox
}

/**
 * The bloom of a lit diffuser, as a camera sees it: strongest facing the
 * fabric, gone once the viewer stands behind the softbox.
 */
function createHalo(radius: number) {
  haloMaterial ??= new SpriteMaterial({
    map: haloTexture(),
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false
  })
  const material = haloMaterial
  const halo = new Sprite(material)
  halo.scale.setScalar(radius * 3.6)
  halo.position.z = 0.02
  const front = new Vector3()
  const centre = new Vector3()
  const towardsViewer = new Vector3()
  halo.onBeforeRender = (_renderer, _scene, viewer) => {
    front.set(0, 0, 1).transformDirection(halo.matrixWorld)
    if (viewer instanceof OrthographicCamera) {
      // A plan is seen along one direction, whatever the camera's position.
      towardsViewer.set(0, 0, 1).transformDirection(viewer.matrixWorld)
    } else {
      towardsViewer.setFromMatrixPosition(viewer.matrixWorld).sub(halo.getWorldPosition(centre))
    }
    const facing = front.dot(towardsViewer.normalize())
    material.opacity = MathUtils.smoothstep(facing, 0, 0.6)
  }
  return halo
}

function haloTexture() {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')!
  const glow = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  // The diffuser covers the inner part; past its edge the glow fades like a lens bloom.
  glow.addColorStop(0, 'rgba(255, 241, 226, 0.5)')
  glow.addColorStop(0.28, 'rgba(255, 241, 226, 0.45)')
  glow.addColorStop(0.36, 'rgba(255, 241, 226, 0.2)')
  glow.addColorStop(0.6, 'rgba(255, 241, 226, 0.05)')
  glow.addColorStop(1, 'rgba(255, 241, 226, 0)')
  context.fillStyle = glow
  context.fillRect(0, 0, size, size)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

/**
 * The front fabric: brightest where the flash faces it, a little darker at the
 * edge, with the faint seams of its eight panels.
 */
function diffuserFace() {
  if (diffuserMaterial) return diffuserMaterial
  const size = 512
  const half = size / 2
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')!
  const falloff = context.createRadialGradient(half, half, 0, half, half, half)
  falloff.addColorStop(0, '#ffffff')
  falloff.addColorStop(0.45, '#f6f3ef')
  falloff.addColorStop(1, '#b9b3ac')
  context.fillStyle = falloff
  context.fillRect(0, 0, size, size)
  context.strokeStyle = 'rgba(120, 110, 100, 0.16)'
  context.lineWidth = 3
  for (let seam = 0; seam < 8; seam += 1) {
    const angle = Math.PI / 2 + (seam * Math.PI) / 4
    context.beginPath()
    context.moveTo(half, half)
    context.lineTo(half + Math.cos(angle) * half, half - Math.sin(angle) * half)
    context.stroke()
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  diffuserMaterial = new MeshBasicMaterial({ color: DIFFUSER_GLOW, map: texture })
  return diffuserMaterial
}

/** A two-section stand column with its locking collar. */
function createColumn(hub: Vector3, top: Vector3) {
  const joint = hub.clone().lerp(top, 0.55)
  return [
    rod(hub, joint, 0.016, metal),
    rod(joint, top, 0.012, alloy),
    rod(joint.clone().setY(joint.y - 0.02), joint.clone().setY(joint.y + 0.02), 0.021, metal)
  ]
}

/** Three telescopic legs from the hub to rubber feet; light stands add braces. */
function createLegs(hub: Vector3, reach: number, { braces }: { braces: boolean }): Object3D[] {
  const parts: Object3D[] = []
  const sections: [number, number, number][] = [
    [0, 0.46, 0.012],
    [0.46, 0.78, 0.0095],
    [0.78, 1, 0.0075]
  ]
  for (let leg = 0; leg < 3; leg += 1) {
    const angle = (leg * Math.PI * 2) / 3 + LEG_TURN
    const foot = new Vector3(
      hub.x + Math.sin(angle) * reach,
      0.012,
      hub.z + Math.cos(angle) * reach
    )
    const along = (share: number) => hub.clone().lerp(foot, share)
    for (const [start, end, radius] of sections) {
      parts.push(rod(along(start), along(end), radius, start === 0 ? metal : alloy))
      if (start > 0) {
        parts.push(rod(along(start - 0.02), along(start + 0.02), radius + 0.0045, metal))
      }
    }
    parts.push(part(new SphereGeometry(0.014, 16, 12), rubber, [foot.x, foot.y, foot.z]))
    if (braces) {
      const collar = hub.clone().setY(hub.y * 0.45)
      parts.push(rod(collar, along(0.5), 0.0055, metal))
    }
  }
  if (braces) {
    const collar = hub.clone().setY(hub.y * 0.45)
    parts.push(rod(collar.clone().setY(collar.y - 0.03), collar.clone().setY(collar.y + 0.03), 0.02, metal))
    parts.push(rod(collar, hub, 0.016, metal))
  }
  return parts
}


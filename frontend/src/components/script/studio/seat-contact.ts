import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three'

/** The soft shadow where a seated presenter's hips and thighs rest on the cushion, in metres. */
const CONTACT_SIZE = { width: 0.5, depth: 0.65 }
/** The shadow lies under the bent thighs, which rest a little below the hips, so the seated body covers its middle. */
export const SEAT_CONTACT_DROP_M = 0.08
/** The thighs reach forward from the hips, so the shadow centres ahead of them. */
export const SEAT_CONTACT_FORWARD_M = 0.18
const CONTACT_DARKNESS = 0.6

let contactTexture: CanvasTexture | undefined

/** A radial falloff: dark in the middle, clear at the edge, so the contact fades into the upholstery. */
function softShadowTexture(): CanvasTexture {
  if (contactTexture) return contactTexture
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const context = canvas.getContext('2d')
  if (context) {
    const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32)
    gradient.addColorStop(0, `rgba(0, 0, 0, ${CONTACT_DARKNESS})`)
    gradient.addColorStop(0.55, `rgba(0, 0, 0, ${CONTACT_DARKNESS * 0.45})`)
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)')
    context.fillStyle = gradient
    context.fillRect(0, 0, 64, 64)
  }
  contactTexture = new CanvasTexture(canvas)
  contactTexture.colorSpace = SRGBColorSpace
  return contactTexture
}

/**
 * A soft dark patch laid flat on a seat cushion, where a seated presenter's hips and thighs press into it.
 * It is placed by the renderer at the cushion's height under the thighs, and hidden unless the person sits.
 */
export function createSeatContact(): Mesh {
  const material = new MeshBasicMaterial({ map: softShadowTexture(), transparent: true, depthWrite: false })
  const mesh = new Mesh(new PlaneGeometry(CONTACT_SIZE.width, CONTACT_SIZE.depth), material)
  mesh.rotation.x = -Math.PI / 2
  mesh.visible = false
  return mesh
}

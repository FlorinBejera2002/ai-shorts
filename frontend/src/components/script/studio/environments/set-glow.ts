import {
  AdditiveBlending,
  CanvasTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  type Texture
} from 'three'

type Vec3 = [number, number, number]

const GLOW_SIZE = 128
/** The panes sit just off the facade, so they do not flicker against its surface. */
const WINDOW_OFFSET = 0.02

/** A soft round gradient: bright in the middle, fading to nothing at the edge. */
export function radialGlowTexture(): Texture {
  const canvas = document.createElement('canvas')
  canvas.width = GLOW_SIZE
  canvas.height = GLOW_SIZE
  const context = canvas.getContext('2d')
  if (context) {
    const centre = GLOW_SIZE / 2
    const gradient = context.createRadialGradient(centre, centre, 0, centre, centre, centre)
    gradient.addColorStop(0, 'rgba(255,255,255,1)')
    gradient.addColorStop(0.45, 'rgba(255,255,255,0.35)')
    gradient.addColorStop(1, 'rgba(255,255,255,0)')
    context.fillStyle = gradient
    context.fillRect(0, 0, GLOW_SIZE, GLOW_SIZE)
  }
  return new CanvasTexture(canvas)
}

/**
 * The warm pool a street lamp throws on the ground: an additive decal, so it lightens
 * the asphalt under the lamp and leaves the rest of the set dark.
 */
export function lightPool(texture: Texture, colour: string, radius: number, position: [number, number]): Mesh {
  const material = new MeshBasicMaterial({
    map: texture,
    color: colour,
    transparent: true,
    opacity: 0.45,
    blending: AdditiveBlending,
    depthWrite: false
  })
  const mesh = new Mesh(new PlaneGeometry(2 * radius, 2 * radius), material)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.set(position[0], 0.005, position[1])
  mesh.renderOrder = 2
  return mesh
}

type FacadeWindows = {
  /** The centre of the facade, on the face that looks into the street. */
  centre: Vec3
  /** Turns the facade: its outward normal is the local +z axis after this rotation about y. */
  rotationY: number
  width: number
  height: number
  columns: number
  rows: number
  /** Which panes glow; the others are dark glass. */
  lit: (column: number, row: number) => boolean
  litColour: string
  darkColour: string
}

/** A grid of small window panes on a facade, some lit from inside and the rest dark. */
export function facadeWindows(options: FacadeWindows): Group {
  const group = new Group()
  group.position.set(...options.centre)
  group.rotation.y = options.rotationY
  const litMaterial = new MeshBasicMaterial({ color: options.litColour })
  const darkMaterial = new MeshBasicMaterial({ color: options.darkColour })
  const paneWidth = options.width / options.columns
  const paneHeight = options.height / options.rows
  for (let row = 0; row < options.rows; row++) {
    for (let column = 0; column < options.columns; column++) {
      const material = options.lit(column, row) ? litMaterial : darkMaterial
      const pane = new Mesh(new PlaneGeometry(paneWidth * 0.6, paneHeight * 0.6), material)
      pane.position.set(
        -options.width / 2 + (column + 0.5) * paneWidth,
        -options.height / 2 + (row + 0.5) * paneHeight,
        WINDOW_OFFSET
      )
      group.add(pane)
    }
  }
  return group
}

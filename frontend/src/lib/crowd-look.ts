import type { BufferGeometry } from 'three'

/**
 * How a crowd member is dressed, as pure data: the role of each drawn part, the colours
 * each role is dealt from, and the stable choices that make one figure differ from the next.
 * It has no three.js, so the crowd's look can be tested without a renderer.
 */

/** The roles a drawn part can play. A tinted role takes a colour per figure; `fixed` keeps its own colour. */
export type CrowdRole = 'skin' | 'hair' | 'top' | 'bottom' | 'shoes' | 'fixed'

/**
 * The colours of each tinted role. Clothes are matte everyday tones, never white, so the
 * crowd stays a calm background to the presenter; skin and hair vary.
 */
export const CROWD_ROLE_TONES: Record<Exclude<CrowdRole, 'fixed'>, readonly string[]> = {
  skin: ['#e7c2a4', '#d6a482', '#bf8a64', '#9b6b4a', '#6f4a33', '#efd0b8', '#c99773'],
  hair: ['#1f1b18', '#3b2a1f', '#5b3f2a', '#2a2623', '#7a6550', '#a3855c', '#4a4440'],
  top: ['#33363b', '#262d39', '#6a3434', '#45473a', '#8a7f6c', '#36424f', '#4b5a6b', '#6b4f3a', '#2f4a43', '#8d949b', '#5e6b4a', '#7a5a6a'],
  bottom: ['#1f2530', '#2c3440', '#3b3d42', '#4a4036', '#24282e', '#55606e', '#6b6458', '#3a4a5e'],
  shoes: ['#1a1714', '#2a2623', '#3b2a1f', '#17191c']
}

/** A salt per tinted role, so each role is dealt its own share of the palette for the same figure. */
const ROLE_SALT: Record<Exclude<CrowdRole, 'fixed'>, number> = { skin: 3, hair: 4, top: 5, bottom: 6, shoes: 7 }
/** The salt of the shade a figure's clothes are lightened or darkened by. */
const SHADE_SALT = 8
/** How much a figure's tones may be lightened or darkened, so no two figures are exact copies. */
export const CROWD_SHADE_RANGE = { min: 0.9, max: 1.06 }

/** The tone a figure's part takes, dealt by the figure's index so neighbours rarely share a colour. */
export function dealTone(role: Exclude<CrowdRole, 'fixed'>, figureIndex: number): string {
  const tones = CROWD_ROLE_TONES[role]
  const share = floorShare(figureIndex, figureIndex * 0.5 + 1, ROLE_SALT[role])
  return tones[Math.min(tones.length - 1, Math.floor(share * tones.length))]!
}

/** A stable brightness factor for a figure, within CROWD_SHADE_RANGE, applied to its tinted parts. */
export function dealShade(figureIndex: number): number {
  const share = floorShare(figureIndex, figureIndex * 0.5 + 1, SHADE_SALT)
  return CROWD_SHADE_RANGE.min + (CROWD_SHADE_RANGE.max - CROWD_SHADE_RANGE.min) * share
}

/**
 * A stable share in [0, 1) for a spot on the floor. `salt` gives an independent share for
 * the same spot, so a figure's build, its turn and its look do not move together.
 */
export function floorShare(x: number, z: number, salt = 0): number {
  const value = Math.sin(x * 12.9898 + z * 78.233 + salt * 37.719) * 43758.5453
  return value - Math.floor(value)
}

/** A stable index below `count` for a spot on the floor; zero when there is nothing to choose from. */
export function floorIndex(x: number, z: number, count: number, salt = 0): number {
  if (count <= 0) return 0
  return Math.min(count - 1, Math.floor(floorShare(x, z, salt) * count))
}

/** One drawn part of a crowd member, with the role that sets its colour. */
export type CrowdPiece = { role: CrowdRole; geometry: BufferGeometry }

/**
 * A body the crowd can draw: its parts, and the hair it may wear. A body that carries its
 * hair among its parts has no separate hair list.
 */
export type CrowdLook = { pieces: CrowdPiece[]; hairs: CrowdPiece[] }

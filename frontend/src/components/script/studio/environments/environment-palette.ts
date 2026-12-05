import type { CoachEnvironmentKind } from '@/lib/coach-environment'
import type { LightSource, Sky as SkyCondition } from '@/lib/shoot'

/**
 * Colours that decide how a set reads at a glance: the night sky, the moonlit fill of
 * the street, and the flat skies of overcast and weather. Pure hex values, so the
 * choices can be tested without three.js; the kits turn them into lights and materials.
 */

/** A dark blue night sky: the street reads as night, and the lamps are the only warm light. */
export const NIGHT_SKY = '#16213a'
/** Cool moonlit fill for the night street; the warm lamps add their own colour on top. */
export const NIGHT_FILL = '#4a5f8a'
const GOLDEN_SKY_FILL = '#a9bddb'
const TWILIGHT_SKY = '#3f5375'
/** Blue hour: the sun is between the horizon and this altitude below it. */
const TWILIGHT_ALTITUDE = -6
const OVERCAST_SKY = '#c4c9cf'
/** Places with a sky dome: they see the sky from the outside or through their windows. */
const SKY_DOME_KINDS: readonly CoachEnvironmentKind[] = ['outdoor', 'car_parked']
const FLAT_SKY: Partial<Record<SkyCondition, string>> = {
  overcast: OVERCAST_SKY,
  rain: '#a9afb6',
  fog: '#d6d9dc',
  snow: '#dde2e8'
}

/**
 * Ambient colour that replaces the light's Kelvin colour, or null to keep it. Golden light
 * on open ground gets a sky-blue fill, so the warm sun reads as gold rather than a brown wash.
 */
export function ambientOverride(kind: CoachEnvironmentKind, lightSource: LightSource): string | null {
  if (kind === 'night_street') return NIGHT_FILL
  if (kind === 'outdoor' && lightSource === 'golden') return GOLDEN_SKY_FILL
  return null
}

/** Flat dome colour for a set, or null when the sky model is drawn. */
export function flatSkyOverride(
  kind: CoachEnvironmentKind,
  lightSource: LightSource,
  sky: SkyCondition | null,
  altitude: number
): string | null {
  if (kind === 'night_street') return NIGHT_SKY
  if (altitude <= 0 && SKY_DOME_KINDS.includes(kind)) return twilightSky(altitude)
  return (sky && FLAT_SKY[sky]) ?? (lightSource === 'sky_overcast' ? OVERCAST_SKY : null)
}

/** Dusk keeps a lit sky after the sun sets; the sky model would go almost black there. */
function twilightSky(altitude: number): string {
  return altitude > TWILIGHT_ALTITUDE ? TWILIGHT_SKY : NIGHT_SKY
}

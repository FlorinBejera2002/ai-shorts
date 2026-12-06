import { Color, MathUtils, SRGBColorSpace, Vector3 } from 'three'
import type { CoachEnvironment, CoachEnvironmentKind, SunRelation } from '@/lib/coach-environment'
import { kelvinToRgb } from '@/lib/light-presets'
import type { LightSource, Sky as SkyCondition, TimeOfDay } from '@/lib/shoot'

/** The light and sky of one scene, in the studio's world space, for the kit of its place. */
export type EnvironmentLighting = {
  kind: CoachEnvironmentKind
  sky: SkyCondition | null
  /** Unit vector from the person towards the sun; below the horizon at dusk and night. */
  sunDirection: Vector3
  /** The sun is above the horizon and lights the set. */
  sunVisible: boolean
  sunColor: Color
  sunIntensity: number
  /** Hard light from the sun or a window casts shadows; soft light does not. */
  castsShadows: boolean
  ambientColor: Color
  ambientIntensity: number
  /** Flat colour of the dome for overcast, fog and night; null when the sky model is drawn. */
  flatSky: Color | null
  /** Haze of the sky model: low for clear air, higher under thin cloud. */
  turbidity: number
}

const UP = new Vector3(0, 1, 0)
const NIGHT_SKY = '#0b0f1a'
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
const TURBIDITY: Partial<Record<SkyCondition, number>> = { clear: 2, partly_cloudy: 6, unknown: 3 }
const DEFAULT_TURBIDITY = 3

/** Sun height used when the shoot has no sun data, so the set still has a plausible light. */
const DEFAULT_ALTITUDE: Record<TimeOfDay, number> = {
  indoor: 40,
  day: 40,
  golden_morning: 6,
  golden_evening: 6,
  blue_hour: -5,
  night: -20
}

/** Compass offset of the sun from the lens for each relation, in degrees. */
const RELATION_BEARING: Record<SunRelation, number> = {
  front: 180,
  side_right: 90,
  side_left: -90,
  back: 0
}

/** Sunlight by source, in the units of the directional light. Missing sources have no sun. */
const SUN_INTENSITY: Partial<Record<LightSource, number>> = {
  sun_direct: 3,
  golden: 2.2,
  window: 1.5,
  mixed: 0.9
}
const SHADOWED_SOURCES: readonly LightSource[] = ['sun_direct', 'golden', 'window']

/** Sky and bounce light by source, in the units of the hemisphere light. */
const AMBIENT_INTENSITY: Partial<Record<LightSource, number>> = {
  sky_overcast: 1.5,
  sky_open_shade: 1.3,
  blue: 1,
  sun_direct: 0.5,
  golden: 0.7,
  window: 0.5,
  kit: 0.5,
  night_street: 0.14,
  night_practical: 0.14
}
const DEFAULT_AMBIENT_INTENSITY = 0.45

/** Planning Kelvin of a light, as an sRGB colour converted for the linear renderer. */
export function kelvinColor(kelvin: number): Color {
  const { r, g, b } = kelvinToRgb(kelvin)
  return new Color().setRGB(r / 255, g / 255, b / 255, SRGBColorSpace)
}

/** The sun's direction for an altitude and a bearing measured from the lens direction. */
function sunDirection(altitude: number, bearing: number, lensForward: Vector3): Vector3 {
  const horizontal = new Vector3(lensForward.x, 0, lensForward.z)
  if (horizontal.lengthSq() < 1e-6) horizontal.set(0, 0, -1)
  // Compass bearings turn clockwise seen from above, which is a negative turn about +y.
  horizontal.normalize().applyAxisAngle(UP, -MathUtils.degToRad(bearing))
  const elevation = MathUtils.degToRad(altitude)
  return horizontal.multiplyScalar(Math.cos(elevation)).add(UP.clone().multiplyScalar(Math.sin(elevation)))
}

function relationBearing(relation: CoachEnvironment['sun']['relation']): number {
  if (relation === null || relation === 'not_visible') return RELATION_BEARING.side_right
  return RELATION_BEARING[relation]
}

/** Dusk keeps a lit sky after the sun sets; the sky model would go almost black there. */
function twilightSkyColour(altitude: number): string {
  return altitude > TWILIGHT_ALTITUDE ? TWILIGHT_SKY : NIGHT_SKY
}

function flatSkyColour(
  kind: CoachEnvironmentKind,
  lightSource: LightSource,
  sky: SkyCondition | null,
  altitude: number
): Color | null {
  if (kind === 'night_street') return new Color(NIGHT_SKY)
  if (altitude <= 0 && SKY_DOME_KINDS.includes(kind)) return new Color(twilightSkyColour(altitude))
  const hex = (sky && FLAT_SKY[sky]) ?? (lightSource === 'sky_overcast' ? OVERCAST_SKY : null)
  return hex ? new Color(hex) : null
}

/**
 * The light of a scene from its environment and the lens direction. Pure values:
 * the kits turn them into three.js lights, and the sun and sky follow the lens, so
 * the front, side and back settings of the coach keep their meaning.
 */
export function environmentLighting(environment: CoachEnvironment, lensForward: Vector3): EnvironmentLighting {
  const { kind, sky, lightPreset, lightSource, sun, timeOfDay } = environment
  const altitude = sun.altitude ?? DEFAULT_ALTITUDE[timeOfDay]
  const sunVisible = altitude > 0
  const sunIntensity = sunVisible ? (SUN_INTENSITY[lightSource] ?? 0) : 0
  return {
    kind,
    sky,
    sunDirection: sunDirection(altitude, relationBearing(sun.relation), lensForward),
    sunVisible,
    sunColor: kelvinColor(lightPreset.kelvin.planning),
    sunIntensity,
    castsShadows: sunIntensity > 0 && SHADOWED_SOURCES.includes(lightSource),
    ambientColor: kelvinColor(lightPreset.kelvin.planning),
    ambientIntensity: AMBIENT_INTENSITY[lightSource] ?? DEFAULT_AMBIENT_INTENSITY,
    flatSky: flatSkyColour(kind, lightSource, sky, altitude),
    turbidity: (sky && TURBIDITY[sky]) ?? DEFAULT_TURBIDITY
  }
}

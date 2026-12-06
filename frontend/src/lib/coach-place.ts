/*
 * The photographed place a scene is filmed in. The coach shows a 360 photo of a real
 * place (a Poly Haven HDRI listed in public/coach/places/places.json) instead of its
 * procedural set when one fits the scene's shoot place, time and sky. Pure: the
 * catalogue is passed in, and this module only type-imports its neighbours.
 */
import type { CoachEnvironment } from './coach-environment'
import type { ShootPlace, Sky, TimeOfDay } from './shoot'

/** The photographed sets: each one is a light and a ground, shared by the places it fits. */
export type PlaceSet =
  | 'park_day_clear'
  | 'park_golden_evening'
  | 'park_overcast'
  | 'street_day'
  | 'street_night'
  | 'home_room'
  | 'office'
  | 'shop_cafe_interior'
  | 'car_parked'
  | 'event_venue'
  | 'mountain'
  | 'park_night'
  | 'park_snow'
  | 'street_snow_night'
  | 'beach'
  | 'rooftop'
  | 'transport_station'

/** The width of the photo drawn as the place: 4k on a desktop, 2k on a compact or low-memory device. */
export type PlaceResolution = '2k' | '4k'
/** The times a photograph was taken in, as listed in places.json. */
export type PlaceTime = 'indoor' | 'day' | 'golden_morning' | 'golden_evening' | 'blue_hour' | 'night'
export type PlaceWeather = 'clear' | 'partly_cloudy' | 'overcast' | 'snow'

/** One entry of places.json. Angles are the equirect column of the sun as a share of the width, times 360. */
export type CoachPlace = {
  id: string
  title: string
  set: PlaceSet
  times: readonly PlaceTime[]
  weather: PlaceWeather | null
  /** Height of the camera that took the photo above its ground, in metres. */
  ground_height_m: number
  sun_azimuth_deg?: number
  sun_elevation_deg?: number
  /**
   * Distance to the photographed walls or horizon, in metres: the radius the photo is
   * projected on. Interiors use about half the room, so their walls stand where the
   * real ones did; outdoor photos keep a far horizon when absent.
   */
  sky_radius_m?: number
  /** Tone mapping exposure that reads the photo naturally; 1 when absent. */
  exposure?: number
  /** Strength of the photo's light on the 3D people, against the photo itself; 1 when absent. */
  environment_intensity?: number
  /** The direct light of the photo: its sun, lamp or window. Absent means soft light only. */
  key_light?: PlaceKeyLight
  /**
   * A soft light from the camera's side, as a phone light or a reflector gives, so the
   * face reads where the photo's own light is weak. Absent means none.
   */
  fill_intensity?: number
  /**
   * Equirect column (share of the width times 360) of the photo's clearest view: flat
   * ground with nothing near the capture point and a fitting background. The photo turns
   * so this column stands behind the person, as the recording camera sees them. Absent
   * means the photo turns by its sun alone.
   */
  view_deg?: number
  /**
   * Equirect column the director's view looks along: open, flat ground for about 15 metres,
   * where the person, the camera and the crowd stand, with a fitting background. The director's
   * view sees the photo from its own projection centre. Absent means `view_deg`.
   */
  director_deg?: number
  /** How far the background may turn from `view_deg` to bring the photo's sun where the coach placed it, in degrees. */
  view_arc_deg?: number
  /**
   * Where the views stand when the capture point is too close to an edge or to clutter: this
   * far from it, in metres, towards the equirect column `stand_deg`. Absent means at the capture point.
   */
  stand_m?: number
  stand_deg?: number
  /**
   * How far from the person the director's view may stand on a small outdoor ground, such as
   * a roof, in metres; rooms take theirs from `sky_radius_m`. Absent leaves the view free.
   */
  director_reach_m?: number
  /**
   * Height of the seat cushion the person sits on in the photo, above its floor, in metres. The
   * presenter's hips rest there and the body below is hidden. Absent stands the person on the floor.
   */
  seat_height_m?: number
  /**
   * Distance from the capture point to the seat the person sits on, in metres, along the photo's
   * director column. The director's view stands at the capture point, so the seat lies at the person.
   */
  seat_m?: number
  /**
   * The photo's files: `light`, a small HDR the people are lit by, and `picture`, the
   * tone-mapped photo drawn as the place, sharper than the HDR at a fraction of its size.
   */
  files: { light: string; picture: Record<PlaceResolution, string> }
  /**
   * Brightness of the drawn photo against its tone-mapped file, as seen on screen (0.5 shows
   * it half as bright); 1 when absent. Night photos are dimmed so they read as night.
   */
  picture_gain?: number
  /**
   * sRGB hex the drawn photo is multiplied by, on top of its mood: it cools or neutralises a
   * photo whose colour does not read as its time, such as a sodium-lit night. White when absent.
   */
  picture_tint?: string
  /**
   * How far from the person the crowd may stand, in metres, where the photo's open ground ends
   * close by: a slope, a wall or a kerb. Absent leaves the set's whole floor to the crowd.
   */
  crowd_reach_m?: number
}

/**
 * The photo's direct light on the 3D people. A photo with a sun is aimed where the coach
 * placed the sun; a lamp or window is aimed at its recorded or brightest column.
 */
export type PlaceKeyLight = {
  /** sRGB hex colour of the light. */
  color: string
  intensity: number
  elevation_deg: number
  /** Equirect column of the lamp or window, as a share of the width times 360; the brightest column when absent. */
  azimuth_deg?: number
}

/** What the scene asks of the place: the coach's environment. The light it has is not asked; the photo brings its own. */
export type PlaceChoice = Pick<CoachEnvironment, 'kind' | 'indoor' | 'timeOfDay' | 'sky' | 'place'>

/**
 * The photographed sets that fit each shoot place. Places without one keep the procedural
 * set. A parked car's photo is its interior, from inside the car, where the person sits.
 * A rooftop has its own photos and otherwise takes the street's, as it is filmed against the city.
 * Public transport is shown at its station.
 */
const SETS_BY_PLACE: Partial<Record<ShootPlace, readonly PlaceSet[]>> = {
  park: ['park_day_clear', 'park_golden_evening', 'park_overcast', 'park_night', 'park_snow'],
  street: ['street_day', 'street_night', 'street_snow_night'],
  rooftop: ['rooftop', 'street_day', 'street_night'],
  beach: ['beach'],
  public_transport: ['transport_station'],
  home: ['home_room'],
  office: ['office'],
  shop_interior: ['shop_cafe_interior'],
  car_parked: ['car_parked'],
  event_venue: ['event_venue'],
  mountain: ['mountain']
}

/**
 * The photo times that fit a scene's time. Interiors are photographed by day or indoors.
 * Blue hour takes its own photo first, then an evening, morning or night one, dimmed and
 * cooled by its mood. A golden time without a golden photo takes a sunny daylight one,
 * warmed and with a low sun.
 */
const TIMES_BY_TIME_OF_DAY: Record<TimeOfDay, readonly PlaceTime[]> = {
  indoor: ['indoor', 'day'],
  day: ['day', 'indoor'],
  golden_morning: ['golden_morning', 'golden_evening', 'day'],
  golden_evening: ['golden_evening', 'golden_morning', 'day'],
  blue_hour: ['blue_hour', 'golden_evening', 'golden_morning', 'night', 'day'],
  night: ['night']
}

/**
 * Whether a photo's weather fits the sky of the scene. A snowy photo shows only under a
 * snowy sky; snow without one keeps the interiors and cars.
 */
function weatherFits(sky: Sky | null, weather: PlaceWeather | null): boolean {
  if (weather === null) return true
  if (weather === 'snow') return sky === 'snow'
  if (sky === null || sky === 'unknown') return true
  if (sky === 'clear' || sky === 'partly_cloudy') return weather !== 'overcast'
  if (sky === 'overcast' || sky === 'rain' || sky === 'fog') return weather === 'overcast'
  return false
}

function setsOf(choice: PlaceChoice): readonly PlaceSet[] | undefined {
  if (choice.kind === 'studio' || choice.place === null) return undefined
  return SETS_BY_PLACE[choice.place]
}

/** Whether a scene's place and time have a photo at all. The studio and places without photos do not. */
export function mayHavePhoto(choice: PlaceChoice): boolean {
  return setsOf(choice) !== undefined && TIMES_BY_TIME_OF_DAY[choice.timeOfDay].length > 0
}

/**
 * The photographed place of a scene, or null when none fits: the studio, a place
 * without photos, a time without light to match, or a sky the photos do not show.
 * The photo times are tried in their order of fit; within one, the place's sets in
 * their order, and within a set the first matching entry of the catalogue wins.
 */
export function choosePlace(catalog: readonly CoachPlace[], choice: PlaceChoice): CoachPlace | null {
  const sets = setsOf(choice)
  if (!sets) return null
  const sky = choice.indoor ? null : choice.sky
  for (const time of TIMES_BY_TIME_OF_DAY[choice.timeOfDay]) {
    const warmed = time === 'day' && isGolden(choice.timeOfDay)
    const fits = catalog.filter(
      (entry) => entry.times.includes(time) && weatherFits(sky, entry.weather) && (!warmed || photoHasSun(entry))
    )
    for (const set of sets) {
      const place = fits.find((entry) => entry.set === set)
      if (place) return place
    }
  }
  return null
}

function isGolden(time: TimeOfDay): boolean {
  return time === 'golden_morning' || time === 'golden_evening'
}

/** Whether a photo shows a sun to light the scene from: daylight skies only, never night or the interiors. */
export function photoHasSun(place: CoachPlace): boolean {
  return (place.weather === 'clear' || place.weather === 'partly_cloudy') && !place.times.includes('night')
}

/** The files a place is drawn with: its light, and its 4k picture, or the 2k one on a compact or low-memory device. */
export function placeFiles(place: CoachPlace, compact: boolean): { resolution: PlaceResolution; light: string; picture: string } {
  const resolution: PlaceResolution = compact ? '2k' : '4k'
  return { resolution, light: place.files.light, picture: place.files.picture[resolution] }
}

/** The equirect angle of a column given as a share of the width, in the atan2(z, x) convention of three's environment maps. */
export function columnAngle(share: number): number {
  return (share - 0.5) * 2 * Math.PI
}

/** The angle of the photo's sun, from its recorded azimuth; null when the photo has no recorded sun. */
export function recordedSunAngle(place: CoachPlace): number | null {
  if (place.sun_azimuth_deg === undefined) return null
  return columnAngle(place.sun_azimuth_deg / 360)
}

/** The elevation of the photo's sun in radians, from its record; null when the photo has no recorded sun height. */
export function recordedSunElevation(place: CoachPlace): number | null {
  if (place.sun_elevation_deg === undefined) return null
  return (place.sun_elevation_deg * Math.PI) / 180
}

/** The unit direction towards a sun at a bearing (atan2(z, x) convention) and an elevation, both in radians. */
export function sunDirection(bearing: number, elevation: number): { x: number; y: number; z: number } {
  return {
    x: Math.cos(elevation) * Math.cos(bearing),
    y: Math.sin(elevation),
    z: Math.cos(elevation) * Math.sin(bearing)
  }
}

/**
 * The turn of the photo about the vertical axis that brings its sun to the target
 * angle. Turning the environment by this amount moves a direction at `photoAngle` to `targetAngle`.
 */
export function photoTurn(photoAngle: number, targetAngle: number): number {
  return photoAngle - targetAngle
}

/** How far the background may turn from a photo's clearest view to follow the coach's sun, when the photo does not say. */
const DEFAULT_VIEW_ARC_DEG = 30

/** An angle brought within half a turn either side of zero. */
function wrapAngle(angle: number): number {
  return angle - 2 * Math.PI * Math.round(angle / (2 * Math.PI))
}

/**
 * The turn of a photo, given the turn that brings its sun where the coach placed it (null
 * when the photo's sun does not light the scene) and the angle the view looks along. A photo
 * with a clearest view keeps that view behind the person, or the director's own view ahead of
 * the director, turning at most its arc towards the sun's turn; other photos follow the sun,
 * or keep their orientation.
 */
export function placeTurn(place: CoachPlace, sunTurn: number | null, lookAngle: number, director = false): number {
  const column = director ? (place.director_deg ?? place.view_deg) : place.view_deg
  if (column === undefined) return sunTurn ?? 0
  const clear = photoTurn(columnAngle(column / 360), lookAngle)
  if (sunTurn === null) return clear
  const arc = ((place.view_arc_deg ?? DEFAULT_VIEW_ARC_DEG) * Math.PI) / 180
  const towardsSun = wrapAngle(sunTurn - clear)
  return clear + Math.min(arc, Math.max(-arc, towardsSun))
}

/**
 * Where the photo's capture point lies from the view it is projected for, on the floor, once
 * the photo is turned: the opposite of where the views stand from it. Zero for a photo seen
 * from where it was taken.
 */
export function captureOffset(place: CoachPlace, turn: number): { x: number; z: number } {
  if (!place.stand_m || place.stand_deg === undefined) return { x: 0, z: 0 }
  const angle = columnAngle(place.stand_deg / 360) - turn
  return { x: -place.stand_m * Math.cos(angle), z: -place.stand_m * Math.sin(angle) }
}

/** The number a 16-bit IEEE half float holds. */
export function halfToNumber(bits: number): number {
  const sign = bits & 0x8000 ? -1 : 1
  const exponent = (bits >> 10) & 0x1f
  const fraction = bits & 0x3ff
  if (exponent === 0) return sign * fraction * 2 ** -24
  if (exponent === 31) return fraction ? Number.NaN : sign * Number.POSITIVE_INFINITY
  return sign * (1 + fraction / 1024) * 2 ** (exponent - 15)
}

/**
 * The column of the brightest sample of a half-float RGBA equirect, as a share of its
 * width. Sampling every `step` pixels keeps the scan cheap; the brightest region is
 * the sun, or the sky around it when the sun is hidden.
 */
export function brightestColumnShare(pixels: Uint16Array, width: number, height: number, step = 4): number {
  let brightest = Number.NEGATIVE_INFINITY
  let column = width / 2
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const index = (y * width + x) * 4
      const luminance =
        0.2126 * halfToNumber(pixels[index]!) +
        0.7152 * halfToNumber(pixels[index + 1]!) +
        0.0722 * halfToNumber(pixels[index + 2]!)
      if (luminance > brightest) {
        brightest = luminance
        column = x + 0.5
      }
    }
  }
  return column / width
}

/** Outdoor photos are projected far away, so their horizon does not move with the viewer. */
export const OUTDOOR_SKY_RADIUS_M = 80
/** The director's view stays this share of the projection radius from the capture point, inside the photo's walls. */
const DIRECTOR_REACH_SHARE = 0.8

/** The height of the presenter's hips when seated, in metres above their feet, as the presenter model stands. */
export const SEATED_HIP_HEIGHT_M = 0.952

/**
 * The height of the photo's floor above the studio floor, in metres: zero, unless the photo shows a seat the
 * person sits on. The floor rises so the seat cushion lies at the hips of a seated presenter.
 */
export function photoFloorHeight(place: CoachPlace): number {
  return place.seat_height_m === undefined ? 0 : SEATED_HIP_HEIGHT_M - place.seat_height_m
}

/**
 * How far the director's view stands from a seated person, in metres: the photo's capture point, so
 * the seat in the photo lies where the person sits. Null when the photo shows no seat.
 */
export function seatedViewDistance(place: CoachPlace): number | null {
  return place.seat_m ?? null
}

/**
 * The height of the director's eye in a seated photo, in metres above the studio floor: the camera
 * height the photo was taken from, above its own floor.
 */
export function seatedViewHeight(place: CoachPlace): number {
  return photoFloorHeight(place) + place.ground_height_m
}

/** The sphere a photo is projected on: its radius and the height it was taken from, in metres. */
export function placeProjection(place: CoachPlace): { radius: number; groundHeight: number } {
  return { radius: place.sky_radius_m ?? OUTDOOR_SKY_RADIUS_M, groundHeight: place.ground_height_m }
}

/**
 * How far from the photo's capture point the director's view may stand. Close to it,
 * the projected walls and floor read straight; far from it, they smear.
 */
export function directorReach(place: CoachPlace): number {
  return place.director_reach_m ?? placeProjection(place).radius * DIRECTOR_REACH_SHARE
}

/** The exposure of the frame and the strength of the photo's soft light on the people. */
/** The sRGB display gamma, which turns a brightness seen on screen into the linear factor the photo is multiplied by. */
const DISPLAY_GAMMA = 2.2

/** The linear factor the drawn photo is multiplied by, for its brightness as seen on screen. */
export function pictureGain(place: CoachPlace): number {
  return (place.picture_gain ?? 1) ** DISPLAY_GAMMA
}

/** The colour the drawn photo is multiplied by, besides its mood: its own tint, white when it has none. */
export function pictureTint(place: CoachPlace): string {
  return place.picture_tint ?? '#ffffff'
}

/**
 * The lowest sun the shadows are cast from, in degrees. A lower sun lays shadows many metres
 * long across the photographed ground, which reads as a drawn stripe rather than a shadow,
 * since the photo's own ground is flat only near the person.
 */
export const LOWEST_SHADOW_SUN_DEG = 28

/** The elevation the direct light is cast from, in radians: the light's own, no lower than the lowest shadow sun. */
export function shadowElevation(elevation: number): number {
  return Math.max(elevation, (LOWEST_SHADOW_SUN_DEG * Math.PI) / 180)
}

export function placeExposure(place: CoachPlace): { exposure: number; environment: number } {
  return { exposure: place.exposure ?? 1, environment: place.environment_intensity ?? 1 }
}

/**
 * The equirect angle of a photo's lamp or window: its recorded column, or the brightest
 * one measured from the photo. Null when the photo has no direct light besides its sun.
 */
export function keyLightAngle(place: CoachPlace, brightestAngle: number): number | null {
  const key = place.key_light
  if (!key) return null
  return key.azimuth_deg === undefined ? brightestAngle : columnAngle(key.azimuth_deg / 360)
}

/**
 * How a photo is shown at the scene's time: the tint of the photo, the scale of its
 * exposure, its soft light and its key light, and whether its sun may light the
 * person. A photo shown at its own time is unchanged; blue hour dims and cools a
 * golden photo, since the sun has set.
 */
export type PlaceMood = {
  /** sRGB hex the photo is multiplied by. */
  tint: string
  exposureScale: number
  environmentScale: number
  /** The key light's colour, or null to keep the photo's own. */
  keyColor: string | null
  keyScale: number
  /** The sun of the photo may light the person. */
  sunlit: boolean
  /** Added to the photo's own fill light. */
  extraFill: number
  /** Height of the sun on the person in degrees, or null to keep the photo's own. */
  sunElevationDeg: number | null
  /** A light from behind the person that outlines hair and shoulders, as a low sun does; null for none. */
  rim: { color: string; intensity: number } | null
}

const PLAIN_MOOD: PlaceMood = {
  tint: '#ffffff',
  exposureScale: 1,
  environmentScale: 1,
  keyColor: null,
  keyScale: 1,
  sunlit: true,
  extraFill: 0,
  sunElevationDeg: null,
  rim: null
}

/** A low sun behind the person draws a warm outline around their hair and shoulders. */
const GOLDEN_RIM = { color: '#ffb468', intensity: 1.4 }

/** A golden photo keeps its own light, and its low sun outlines the person from behind. */
const GOLDEN_PHOTO_MOOD: PlaceMood = { ...PLAIN_MOOD, rim: GOLDEN_RIM }

/** After sunset the sky is blue and the light soft: the golden photo dims and cools, and the sun leaves. */
const BLUE_HOUR_MOOD: PlaceMood = {
  tint: '#5f78bd',
  exposureScale: 0.42,
  environmentScale: 0.6,
  keyColor: '#aebfff',
  keyScale: 0.3,
  sunlit: false,
  extraFill: 0.15,
  sunElevationDeg: null,
  rim: { color: '#9fb4ff', intensity: 0.5 }
}

/** A daylight photo at a golden time: warmed, a little dimmer, with a low warm sun on the person. */
const GOLDEN_MOOD: PlaceMood = {
  tint: '#ffc792',
  exposureScale: 0.85,
  environmentScale: 0.85,
  keyColor: '#ffb771',
  keyScale: 0.9,
  sunlit: true,
  extraFill: 0,
  sunElevationDeg: 14,
  rim: GOLDEN_RIM
}

/**
 * The mood of a photo at a scene's time. A night or blue-hour photo already has its
 * light, so only the others change at blue hour; a golden time warms a photo taken by
 * day, and a golden photo keeps its own colours with a warm outline on the person.
 */
export function placeMood(place: CoachPlace, timeOfDay: TimeOfDay): PlaceMood {
  if (timeOfDay === 'blue_hour') {
    return place.times.includes('night') || place.times.includes('blue_hour') ? PLAIN_MOOD : BLUE_HOUR_MOOD
  }
  if (!isGolden(timeOfDay) || place.sky_radius_m !== undefined) return PLAIN_MOOD
  if (place.times.some((time) => time === 'golden_morning' || time === 'golden_evening')) return GOLDEN_PHOTO_MOOD
  return photoHasSun(place) ? GOLDEN_MOOD : PLAIN_MOOD
}

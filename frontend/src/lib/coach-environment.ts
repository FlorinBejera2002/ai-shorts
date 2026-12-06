/*
 * The environment a scene is filmed in, derived from its shoot block and the
 * production plan: the kind of place, the sky, the sun and the light that goes
 * with them. Pure; the light table and the sun calculation are passed in, so this
 * module only type-imports its neighbours.
 */
import type { LightKit, LightPreset, LightPresetTable } from './light-presets'
import type {
  Crowd,
  LightSource,
  PresenterCount,
  PresetId,
  Production,
  Shoot,
  ShootPlace,
  Sky,
  TimeOfDay
} from './shoot'
import type { SunDay, SunPosition, TimeWindow } from './sun-position'

export type CoachEnvironmentKind =
  | 'studio'
  | 'room'
  | 'outdoor'
  | 'night_street'
  | 'car_parked'
  | 'public_interior'

/** Where the sun falls on the person, as the lens sees them. */
export type SunRelation = 'front' | 'side_left' | 'side_right' | 'back'
/** The sun setting chosen by hand on the coach, which overrides the calculated relation. */
export type SunRelationOverride = 'front' | 'side' | 'back'
export type ExposureIndicator =
  | 'expose_face'
  | 'low_light'
  | 'sun_in_frame'
  | 'harsh_noon'
  | 'back_light'
  | 'passing_cloud'

export type SunState = {
  /** Degrees above the horizon at the scene's moment; null when the sun is unknown. */
  altitude: number | null
  /** Compass bearing of the sun, 0 = north, clockwise; null when unknown. */
  azimuth: number | null
  /** Sun bearing minus the lens bearing, in (-180, 180]; 0 means the sun is behind the lens. */
  relativeAzimuth: number | null
  /** `not_visible` when the sun is below the horizon; null when no relation is known. */
  relation: SunRelation | 'not_visible' | null
  /** The sun is within IN_FRAME_DEGREES of the lens axis. */
  inFrame: boolean
}

/** The people in a scene, from its plan. A scene without a shoot plan has one presenter and nobody else. */
export type CoachPeople = {
  /** The crowd of the scene's location. */
  crowd: Crowd
  /** Presenters on camera; a second one is drawn as a neutral capsule. */
  presenterCount: PresenterCount
  /** Featured people in the camera's field, behind the subject. */
  featuredCount: number
  /** The subject walks in the scene, so it bobs with its steps. */
  walkingSubject: boolean
}

export type CoachEnvironment = {
  kind: CoachEnvironmentKind
  /** The shoot place of the scene's location; null for scenes without a shoot plan. */
  place: ShootPlace | null
  /** Filmed indoors, where the camera's ceiling limit applies. */
  indoor: boolean
  sky: Sky | null
  timeOfDay: TimeOfDay
  lightSource: LightSource
  lightPreset: LightPreset
  sun: SunState
  indicators: ExposureIndicator[]
  /** Kit for the scene; empty for scenes without a shoot block. */
  kit: LightKit[]
  people: CoachPeople
}

export type SunInput = {
  day: SunDay
  /** The sun's position at an instant; the caller computes it with sunPositionAt. */
  positionAt: (instant: Date) => SunPosition
}

export type CoachEnvironmentInput = {
  presets: LightPresetTable
  /** Absent for scripts written before the plan; they are filmed in the studio. */
  shoot?: Pick<Shoot, 'location_id' | 'time_of_day' | 'light' | 'subjects' | 'motion'>
  production?: Pick<Production, 'locations' | 'sky' | 'talent_count'>
  /** The lens direction of the scene's camera, in degrees, as placeCamera returns them. */
  camera?: { yaw: number; pitch: number }
  sun?: SunInput
  sunOverride?: SunRelationOverride
}

/** Featured people are declared without a count; a declared scene places this many. */
const FEATURED_PEOPLE_WHEN_DECLARED = 2
/** The sun is in the frame when it is this close to the lens axis, in degrees. */
export const IN_FRAME_DEGREES = 20
/** Above this altitude, direct sun makes harsh shadows under the eyes and nose. */
export const HARSH_NOON_ALTITUDE = 45
/** Lens bearings within this range of the sun's relative bearing count as front or back light. */
const BACK_LIGHT_DEGREES = 45
const FRONT_LIGHT_DEGREES = 135
const LEGACY_LIGHT_SOURCE: LightSource = 'kit'

const OUTDOOR_PLACES: readonly ShootPlace[] = ['street', 'park', 'beach', 'mountain', 'rooftop', 'event_venue']
const ROOM_PLACES: readonly ShootPlace[] = ['home', 'office']
const PUBLIC_INTERIOR_PLACES: readonly ShootPlace[] = ['shop_interior', 'public_transport']

/** Places with a sky in view: outdoors, and a parked car's windows. */
const SKY_KINDS: readonly CoachEnvironmentKind[] = ['outdoor', 'night_street', 'car_parked']
const INDOOR_KINDS: readonly CoachEnvironmentKind[] = ['studio', 'room', 'public_interior']

function placeOf(
  shoot: CoachEnvironmentInput['shoot'],
  production: CoachEnvironmentInput['production']
): ShootPlace | null {
  if (!shoot) return null
  return production?.locations.find((location) => location.id === shoot.location_id)?.place ?? null
}

function environmentKind(
  shoot: CoachEnvironmentInput['shoot'],
  production: CoachEnvironmentInput['production']
): CoachEnvironmentKind {
  if (!shoot) return 'studio'
  const place = production?.locations.find((location) => location.id === shoot.location_id)?.place
  if (!place || place === 'studio') return 'studio'
  if (place === 'car_parked') return 'car_parked'
  if (ROOM_PLACES.includes(place)) return 'room'
  if (PUBLIC_INTERIOR_PLACES.includes(place)) return 'public_interior'
  if (OUTDOOR_PLACES.includes(place)) return shoot.time_of_day === 'night' ? 'night_street' : 'outdoor'
  return 'studio'
}

/** Presets where the presenter is the operator and walks with the camera; the bob follows their steps. */
const SUBJECT_WALKING_PRESETS: readonly PresetId[] = [
  'subject_walk_fixed_camera',
  'walk_selfie',
  'chest_pov_walk'
]

function isSubjectWalk(preset: PresetId | undefined): boolean {
  return preset !== undefined && SUBJECT_WALKING_PRESETS.includes(preset)
}

function peopleOf(
  shoot: CoachEnvironmentInput['shoot'],
  production: CoachEnvironmentInput['production']
): CoachPeople {
  const location = production?.locations.find((item) => item.id === shoot?.location_id)
  return {
    crowd: location?.crowd ?? 'none',
    presenterCount: production?.talent_count ?? 1,
    featuredCount: shoot?.subjects?.bystanders === 'featured' ? FEATURED_PEOPLE_WHEN_DECLARED : 0,
    walkingSubject: isSubjectWalk(shoot?.motion?.preset)
  }
}

/** Whether a scene is filmed indoors, where the ceiling limits the camera. Needs only the plan. */
export function isIndoorEnvironment(
  shoot: CoachEnvironmentInput['shoot'],
  production: CoachEnvironmentInput['production']
): boolean {
  return INDOOR_KINDS.includes(environmentKind(shoot, production))
}

/** The instant the coach uses for the sun of a time of day: the middle of that light window. */
function momentOf(timeOfDay: TimeOfDay, day: SunDay): Date | null {
  const span = windowFor(timeOfDay, day)
  if (!span) return null
  return new Date((span.start.getTime() + span.end.getTime()) / 2)
}

function windowFor(timeOfDay: TimeOfDay, day: SunDay): TimeWindow | null {
  switch (timeOfDay) {
    case 'day':
      return { start: day.solarNoon, end: day.solarNoon }
    case 'golden_morning':
      return day.goldenMorning
    case 'golden_evening':
      return day.goldenEvening
    case 'blue_hour':
      return day.blueEvening ?? day.blueMorning
    case 'night':
      return day.night
    case 'indoor':
      return null
  }
}

/** Compass bearing the lens points at, for a camera yaw. Yaw 0 films towards the south. */
function lensBearing(yaw: number): number {
  return normalizeDegrees(yaw + 180)
}

function normalizeDegrees(degrees: number): number {
  return ((degrees % 360) + 360) % 360
}

/** Signed difference in (-180, 180]. */
function signedDifference(from: number, to: number): number {
  const difference = normalizeDegrees(to - from)
  return difference > 180 ? difference - 360 : difference
}

function relationOf(relativeAzimuth: number): SunRelation {
  const distance = Math.abs(relativeAzimuth)
  if (distance <= BACK_LIGHT_DEGREES) return 'back'
  if (distance >= FRONT_LIGHT_DEGREES) return 'front'
  return relativeAzimuth > 0 ? 'side_right' : 'side_left'
}

/** Angle between the lens axis and the sun, in degrees, with the lens pitched by `pitch`. */
function angleFromLensAxis(altitude: number, relativeAzimuth: number, pitch: number): number {
  const rad = Math.PI / 180
  const cosine =
    Math.cos(altitude * rad) * Math.cos(pitch * rad) * Math.cos(relativeAzimuth * rad) +
    Math.sin(altitude * rad) * Math.sin(pitch * rad)
  return (Math.acos(Math.min(1, Math.max(-1, cosine))) * 180) / Math.PI
}

function unknownSun(relation: SunState['relation'] = null): SunState {
  return { altitude: null, azimuth: null, relativeAzimuth: null, relation, inFrame: false }
}

function overriddenRelation(
  override: SunRelationOverride,
  calculated: SunRelation | 'not_visible' | null
): SunRelation {
  if (override === 'front') return 'front'
  if (override === 'back') return 'back'
  return calculated === 'side_left' || calculated === 'side_right' ? calculated : 'side_right'
}

/**
 * The sun at the scene's time, placed against the lens. Below the horizon there is
 * no relation, and an override does not create one: a night scene raises no sun warnings.
 */
function sunState(
  timeOfDay: TimeOfDay,
  sun: SunInput | undefined,
  camera: CoachEnvironmentInput['camera'],
  override: SunRelationOverride | undefined
): SunState {
  const instant = sun ? momentOf(timeOfDay, sun.day) : null
  const position = sun && instant ? sun.positionAt(instant) : null
  const forcedRelation = override ? overriddenRelation(override, null) : null
  if (!position || !camera) return unknownSun(forcedRelation)
  const relativeAzimuth = signedDifference(lensBearing(camera.yaw), position.azimuth)
  const visible = position.altitude > 0
  const calculated: SunRelation | 'not_visible' = visible ? relationOf(relativeAzimuth) : 'not_visible'
  return {
    altitude: position.altitude,
    azimuth: position.azimuth,
    relativeAzimuth,
    relation: visible && override ? overriddenRelation(override, calculated) : calculated,
    inFrame: visible && angleFromLensAxis(position.altitude, relativeAzimuth, camera.pitch) < IN_FRAME_DEGREES
  }
}

function exposureIndicators(
  preset: LightPreset,
  lightSource: LightSource,
  sun: SunState,
  sky: Sky | null
): ExposureIndicator[] {
  const indicators: ExposureIndicator[] = []
  if (preset.exposure.includes('expose_face') || sun.relation === 'back') indicators.push('expose_face')
  if (preset.lowLight) indicators.push('low_light')
  if (sun.inFrame) indicators.push('sun_in_frame')
  if (lightSource === 'sun_direct' && sun.altitude !== null && sun.altitude >= HARSH_NOON_ALTITUDE) {
    indicators.push('harsh_noon')
  }
  if (sun.relation === 'back') indicators.push('back_light')
  // Broken cloud moves the sun in and out of the shot, so exposure has to be held.
  if (sun.altitude !== null && sun.altitude > 0 && sky === 'partly_cloudy') indicators.push('passing_cloud')
  return indicators
}

/** Everything the coach needs to light and label a scene's environment. */
export function coachEnvironment(input: CoachEnvironmentInput): CoachEnvironment {
  const kind = environmentKind(input.shoot, input.production)
  const timeOfDay: TimeOfDay = input.shoot?.time_of_day ?? 'indoor'
  const lightSource: LightSource = input.shoot?.light.source ?? LEGACY_LIGHT_SOURCE
  const lightPreset = input.presets[lightSource]
  const sun =
    kind === 'studio'
      ? unknownSun()
      : sunState(timeOfDay, input.sun, input.camera, input.sunOverride)
  const sky = SKY_KINDS.includes(kind) ? (input.production?.sky ?? null) : null
  return {
    kind,
    place: placeOf(input.shoot, input.production),
    indoor: INDOOR_KINDS.includes(kind),
    sky,
    timeOfDay,
    lightSource,
    lightPreset,
    sun,
    indicators: exposureIndicators(lightPreset, lightSource, sun, sky),
    kit: input.shoot ? [...lightPreset.kit] : [],
    people: peopleOf(input.shoot, input.production)
  }
}

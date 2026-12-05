/*
 * Filming plan vocabulary and rules. SHOOT_CATALOG mirrors
 * backend/internal/scripts/prompts/shoot.json; a test keeps the two equal.
 * The normalizers follow backend/internal/scripts/production.go and shoot.go,
 * so a plan reads the same here as it does after the server has saved it.
 */

export const SHOOT_CATALOG = {
  schemaVersion: 2,
  defaultCity: 'bucharest',
  cities: [
    { id: 'bucharest', lat: 44.4268, lon: 26.1025, timezone: 'Europe/Bucharest' },
    { id: 'cluj-napoca', lat: 46.7712, lon: 23.6236, timezone: 'Europe/Bucharest' },
    { id: 'iasi', lat: 47.1585, lon: 27.6014, timezone: 'Europe/Bucharest' },
    { id: 'timisoara', lat: 45.7489, lon: 21.2087, timezone: 'Europe/Bucharest' },
    { id: 'constanta', lat: 44.1733, lon: 28.6383, timezone: 'Europe/Bucharest' },
    { id: 'brasov', lat: 45.6427, lon: 25.5887, timezone: 'Europe/Bucharest' },
    { id: 'sibiu', lat: 45.7983, lon: 24.1256, timezone: 'Europe/Bucharest' },
    { id: 'oradea', lat: 47.0465, lon: 21.9189, timezone: 'Europe/Bucharest' },
    { id: 'craiova', lat: 44.3302, lon: 23.7949, timezone: 'Europe/Bucharest' },
    { id: 'galati', lat: 45.4353, lon: 28.008, timezone: 'Europe/Bucharest' },
    { id: 'ploiesti', lat: 44.9461, lon: 26.0296, timezone: 'Europe/Bucharest' }
  ],
  sky: ['clear', 'partly_cloudy', 'overcast', 'rain', 'fog', 'snow', 'unknown'],
  defaultSky: 'unknown',
  maxLocations: 4,
  maxTalentCount: 1,
  placeGroups: {
    indoor: ['studio', 'home', 'office', 'shop_interior'],
    vehicle: ['car_parked', 'public_transport'],
    outdoor: ['street', 'park', 'beach', 'mountain', 'rooftop', 'event_venue']
  },
  places: [
    'studio',
    'home',
    'office',
    'shop_interior',
    'car_parked',
    'public_transport',
    'street',
    'park',
    'beach',
    'mountain',
    'rooftop',
    'event_venue'
  ],
  defaultPlace: 'studio',
  permitStatus: ['none_needed', 'unknown', 'requested', 'granted'],
  defaultPermitStatus: 'unknown',
  noise: ['quiet', 'moderate', 'loud'],
  defaultNoise: 'quiet',
  crowd: ['none', 'few', 'busy'],
  defaultCrowd: 'none',
  mics: ['phone_internal', 'lav_wired', 'lav_wireless', 'shotgun', 'boom'],
  defaultMic: 'phone_internal',
  devices: ['phone', 'camera', 'pocket', 'action', 'webcam'],
  defaultDevice: 'phone',
  timesOfDay: ['indoor', 'day', 'golden_morning', 'golden_evening', 'blue_hour', 'night'],
  timeOfDayByGroup: {
    indoor: ['indoor', 'day'],
    vehicle: ['day', 'golden_morning', 'golden_evening', 'blue_hour'],
    outdoor: ['day', 'golden_morning', 'golden_evening', 'blue_hour', 'night']
  },
  defaultTimeOfDayByGroup: { indoor: 'indoor', vehicle: 'day', outdoor: 'day' },
  lightSources: [
    'kit',
    'window',
    'sun_direct',
    'sky_overcast',
    'sky_open_shade',
    'golden',
    'blue',
    'night_street',
    'night_practical',
    'mixed'
  ],
  lightSourcesByGroup: {
    indoor: ['kit', 'window', 'sky_overcast', 'sky_open_shade', 'night_practical', 'mixed'],
    vehicle: ['window', 'sun_direct', 'sky_overcast', 'sky_open_shade', 'golden', 'blue', 'mixed'],
    outdoor: [
      'kit',
      'window',
      'sun_direct',
      'sky_overcast',
      'sky_open_shade',
      'golden',
      'blue',
      'night_street',
      'night_practical',
      'mixed'
    ]
  },
  lightByTime: {
    indoor: 'kit',
    golden_morning: 'golden',
    golden_evening: 'golden',
    blue_hour: 'blue',
    night: 'night_street'
  },
  lightBySky: {
    clear: 'sun_direct',
    partly_cloudy: 'sky_open_shade',
    overcast: 'sky_overcast',
    rain: 'sky_overcast',
    fog: 'sky_overcast',
    snow: 'sky_overcast',
    unknown: 'sky_overcast'
  },
  indoorDayLight: 'window',
  lightExposures: ['expose_face', 'expose_sky', 'balanced', 'night_lock'],
  exposureBySource: {
    kit: 'balanced',
    window: 'expose_face',
    sun_direct: 'expose_face',
    sky_overcast: 'balanced',
    sky_open_shade: 'balanced',
    golden: 'expose_face',
    blue: 'balanced',
    night_street: 'night_lock',
    night_practical: 'night_lock',
    mixed: 'balanced'
  },
  legacyLighting: {
    soft_key_left: 'kit',
    window_right: 'window',
    dramatic_backlight: 'kit',
    flat_daylight: 'sky_overcast',
    product_softbox: 'kit'
  },
  defaults: {
    lighting: 'soft_key_left',
    voiceEmotion: 'confident',
    lens: 'auto',
    lensMm: 35,
    audioCapture: 'live_sync',
    wind: 'none',
    bystanders: 'none',
    coverage: 'main',
    stabilisation: 'none',
    side: 'right'
  },
  voiceEmotions: ['confident', 'warm', 'excited', 'calm', 'urgent', 'playful', 'authoritative'],
  rigs: ['tripod', 'handheld', 'gimbal', 'selfie_stick', 'slider', 'chest_mount', 'car_mount', 'fixed_stand'],
  operatorKinds: ['none', 'self', 'helper', 'two_helpers'],
  operatorHelpers: { none: 0, self: 0, helper: 1, two_helpers: 2 },
  stabilisation: ['none', 'eis', 'gimbal', 'mechanical'],
  phoneLenses: ['auto', 'front', '0.5x', '1x', '2x', 'tele'],
  focalLengths: [10, 12, 16, 20, 24, 28, 35, 50, 70, 85, 100, 135],
  audioCaptures: ['live_sync', 'live_backup', 'voice_over', 'adr_pickup', 'music_only'],
  wind: ['none', 'low', 'high'],
  audioNoise: ['quiet', 'ambient', 'busy'],
  audioNoiseByLocationNoise: { quiet: 'quiet', moderate: 'ambient', loud: 'busy' },
  bystanders: ['none', 'incidental', 'featured'],
  coverage: ['establishing', 'main', 'insert', 'detail', 'reaction', 'cutaway'],
  hazards: ['traffic', 'water', 'height', 'heat', 'cold', 'low_light', 'animals', 'none'],
  hazardsForModel: ['none', 'heat', 'cold', 'low_light', 'animals'],
  sides: ['left', 'right'],
  motionLimits: { distance_m: [0, 6], angle_deg: [0, 180] },
  keyframeLimit: 240,
  keyframeFields: {
    t: [0, 12],
    camera_x: [-6, 6],
    camera_z: [-6, 6],
    camera_height: [0.4, 2.6],
    camera_yaw: [-180, 180],
    camera_pitch: [-90, 90],
    subject_x: [-6, 6],
    subject_z: [-6, 6]
  },
  presets: {
    static_tripod: { operator: 'none', rigs: ['tripod', 'fixed_stand'], groups: ['indoor', 'vehicle', 'outdoor'] },
    subject_walk_fixed_camera: { operator: 'self', rigs: ['tripod'], groups: ['indoor', 'outdoor'] },
    walk_selfie: { operator: 'self', rigs: ['selfie_stick', 'handheld'], groups: ['indoor', 'outdoor'] },
    handheld_stand_drift: { operator: 'self', rigs: ['handheld'], groups: ['indoor', 'vehicle', 'outdoor'] },
    helper_push_in: { operator: 'helper', rigs: ['handheld', 'gimbal', 'slider'], groups: ['indoor', 'outdoor'] },
    helper_pull_out: { operator: 'helper', rigs: ['handheld', 'gimbal', 'slider'], groups: ['indoor', 'outdoor'] },
    helper_side_track: { operator: 'helper', rigs: ['handheld', 'gimbal', 'slider'], groups: ['indoor', 'outdoor'] },
    helper_follow_behind: { operator: 'helper', rigs: ['handheld', 'gimbal'], groups: ['indoor', 'outdoor'] },
    helper_lead: {
      operator: 'helper',
      rigs: ['handheld', 'gimbal'],
      groups: [],
      places: ['studio', 'home', 'office']
    },
    helper_orbit: { operator: 'helper', rigs: ['handheld', 'gimbal'], groups: ['indoor', 'outdoor'] },
    tripod_pan: { operator: 'helper', rigs: ['tripod'], groups: ['indoor', 'vehicle', 'outdoor'] },
    tripod_tilt: { operator: 'helper', rigs: ['tripod'], groups: ['indoor', 'vehicle', 'outdoor'] },
    lens_zoom: { operator: 'helper', rigs: ['tripod', 'handheld'], groups: ['indoor', 'vehicle', 'outdoor'] },
    slider_dolly: { operator: 'helper', rigs: ['slider'], groups: ['indoor', 'outdoor'] },
    chest_pov_walk: { operator: 'self', rigs: ['chest_mount'], groups: ['indoor', 'outdoor'] },
    handoff: { operator: 'two_helpers', rigs: ['handheld'], groups: ['indoor', 'outdoor'] },
    whip_pan: { operator: 'self', rigs: ['gimbal', 'chest_mount'], groups: ['indoor', 'outdoor'], optIn: true },
    car_parked_passenger: { operator: 'none', rigs: ['car_mount'], groups: [], places: ['car_parked'] },
    custom: {
      operator: 'none',
      rigs: ['tripod', 'handheld', 'gimbal', 'selfie_stick', 'slider', 'chest_mount', 'car_mount', 'fixed_stand'],
      groups: ['indoor', 'vehicle', 'outdoor'],
      keyframes: true
    }
  },
  presetFallback: { carParked: 'car_parked_passenger', default: 'static_tripod' },
  selfiePresets: ['walk_selfie'],
  selfieRigs: ['selfie_stick'],
  defaultOperators: { solo: true, helperCount: 0 }
} as const

type Catalog = typeof SHOOT_CATALOG

export type CityId = Catalog['cities'][number]['id']
export type Sky = Catalog['sky'][number]
export type ShootPlace = Catalog['places'][number]
export type PlaceGroup = keyof Catalog['placeGroups']
export type PermitStatus = Catalog['permitStatus'][number]
export type Noise = Catalog['noise'][number]
export type Crowd = Catalog['crowd'][number]
export type ShootMic = Catalog['mics'][number]
export type ShootDevice = Catalog['devices'][number]
export type TimeOfDay = Catalog['timesOfDay'][number]
export type LightSource = Catalog['lightSources'][number]
export type LightExposure = Catalog['lightExposures'][number]
export type Rig = Catalog['rigs'][number]
export type OperatorKind = Catalog['operatorKinds'][number]
export type Stabilisation = Catalog['stabilisation'][number]
export type PhoneLens = Catalog['phoneLenses'][number]
export type AudioCapture = Catalog['audioCaptures'][number]
export type Wind = Catalog['wind'][number]
export type AudioNoise = Catalog['audioNoise'][number]
export type Bystanders = Catalog['bystanders'][number]
export type Coverage = Catalog['coverage'][number]
export type Hazard = Exclude<Catalog['hazards'][number], 'none'>
export type Side = Catalog['sides'][number]
export type PresetId = keyof Catalog['presets']
export type HelperCount = 0 | 1 | 2

export type ShootLocation = {
  id: string
  label: string
  place: ShootPlace
  public: boolean
  permit_status: PermitStatus
  noise: Noise
  crowd: Crowd
}

export type ShootEquipment = {
  device: ShootDevice
  gimbal: boolean
  tripod: boolean
  mic: ShootMic[]
  windscreen: boolean
  nd_filters: boolean
  light_kit: boolean
  power_bank: boolean
  spare_battery: boolean
}

export type ShootOperators = { solo: boolean; helper_count: HelperCount }

/** The filming plan of a script. `time_of_day` is the brief's choice for the whole day. */
export type Production = {
  schema_version: number
  date: string
  city_id: CityId
  sky: Sky
  time_of_day: TimeOfDay
  locations: ShootLocation[]
  talent_count: 1
  talent_minor: boolean
  equipment: ShootEquipment
  operators_available: ShootOperators
}

export type ShootKeyframe = Record<string, number>

export type ShootMotion = {
  version: 1
  preset: PresetId
  params: { distance_m: number; angle_deg: number; side: Side }
  rig: Rig
  operator: { kind: OperatorKind; count: number }
  lens: PhoneLens
  stabilisation: Stabilisation
  keyframes?: ShootKeyframe[]
}

/** The shoot block of one scene. The derived flags are computed, never sent by the model. */
export type Shoot = {
  location_id: string
  time_of_day: TimeOfDay
  light: { source: LightSource; exposure: LightExposure }
  motion: ShootMotion
  audio: { capture: AudioCapture; mic: ShootMic; wind: Wind; noise: AudioNoise }
  subjects: { count: 1; bystanders: Bystanders; minor_present: boolean }
  coverage: Coverage
  hazards: Hazard[]
  wardrobe_id?: string
  requires_permit: boolean
  permit_unknown: boolean
  requires_release: boolean
  guardian_consent_required: boolean
  low_light: boolean
  bystander_risk: boolean
}

type Dictionary = Record<string, unknown>

const LOCATION_ID_PATTERN = /^[a-z0-9][a-z0-9_-]{0,39}$/
const MAX_LOCATION_LABEL = 80
const MAX_WARDROBE_ID = 40
const MAX_HAZARDS = 8
/** The brief's starting choice; studio and home plans are indoors. */
const DEFAULT_TIME_OF_DAY: TimeOfDay = 'indoor'

function isRecord(value: unknown): value is Dictionary {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function asRecord(value: unknown): Dictionary {
  return isRecord(value) ? value : {}
}

/** Lowercases a token and joins its words with underscores, as the server does. */
function enumToken(value: unknown): string {
  if (typeof value !== 'string') return ''
  return value.trim().toLowerCase().split(/\s+/).filter(Boolean).join('_').replaceAll('-', '_')
}

/** Identifiers keep their hyphens, such as city and location ids. */
function idToken(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : ''
}

function oneOf<T extends string>(allowed: readonly T[], value: unknown, fallback: T): T {
  const token = enumToken(value)
  return allowed.find((option) => option === token) ?? fallback
}

function oneOfId<T extends string>(allowed: readonly T[], value: unknown, fallback: T): T {
  const id = idToken(value)
  return allowed.find((option) => option === id) ?? fallback
}

/** Keeps the allowed entries once each, up to a limit. Other entries are dropped. */
function allowedList<T extends string>(value: unknown, allowed: readonly T[], limit: number): T[] {
  const permitted = new Set<string>(allowed)
  const kept = new Set<T>()
  for (const item of Array.isArray(value) ? value : []) {
    const token = enumToken(item) as T
    if (kept.size === limit) break
    if (permitted.has(token)) kept.add(token)
  }
  return [...kept]
}

/** Parses numbers the way the server does: blank text is missing, not zero. */
function numberOr(value: unknown, fallback: number): number {
  const text = typeof value === 'string' ? value.trim() : value
  if (text === '') return fallback
  const parsed = typeof text === 'string' ? Number(text) : text
  return typeof parsed === 'number' && Number.isFinite(parsed) ? parsed : fallback
}

function clamp(value: number, [min, max]: readonly [number, number]): number {
  return Math.min(max, Math.max(min, value))
}

function first<T>(list: readonly T[]): T {
  return list[0] as T
}

function placeGroup(place: ShootPlace): PlaceGroup {
  const groups = Object.keys(SHOOT_CATALOG.placeGroups) as PlaceGroup[]
  return groups.find((group) => (SHOOT_CATALOG.placeGroups[group] as readonly string[]).includes(place)) ?? 'outdoor'
}

function isValidDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false
  const parsed = new Date(`${text}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === text
}

function nextLocationId(existing: ShootLocation[]): string {
  for (let n = existing.length + 1; ; n++) {
    const id = `loc-${n}`
    if (!existing.some((location) => location.id === id)) return id
  }
}

function normalizeLocationId(value: unknown, existing: ShootLocation[]): string {
  const id = idToken(value)
  if (LOCATION_ID_PATTERN.test(id) && !existing.some((location) => location.id === id)) return id
  return nextLocationId(existing)
}

/** Outdoor places and public places need a permit check; a private indoor place does not. */
export function isOutdoorLocation(location: Pick<ShootLocation, 'place' | 'public'>): boolean {
  return placeGroup(location.place) !== 'indoor' || location.public
}

function normalizeLocation(raw: Dictionary, existing: ShootLocation[]): ShootLocation {
  const place = oneOf(SHOOT_CATALOG.places, raw.place, SHOOT_CATALOG.defaultPlace)
  const isPublic = raw.public === true
  const label = typeof raw.label === 'string' ? raw.label.trim() : ''
  return {
    id: normalizeLocationId(raw.id, existing),
    label: Array.from(label).slice(0, MAX_LOCATION_LABEL).join(''),
    place,
    public: isPublic,
    permit_status: oneOf(
      SHOOT_CATALOG.permitStatus,
      raw.permit_status,
      isOutdoorLocation({ place, public: isPublic }) ? SHOOT_CATALOG.defaultPermitStatus : 'none_needed'
    ),
    noise: oneOf(SHOOT_CATALOG.noise, raw.noise, SHOOT_CATALOG.defaultNoise),
    crowd: oneOf(SHOOT_CATALOG.crowd, raw.crowd, SHOOT_CATALOG.defaultCrowd)
  }
}

/** A new location with default values, ready for the brief. */
export function createLocation(existing: ShootLocation[]): ShootLocation {
  return normalizeLocation({}, existing)
}

function normalizeLocations(value: unknown): ShootLocation[] {
  const locations: ShootLocation[] = []
  for (const item of Array.isArray(value) ? value : []) {
    if (locations.length === SHOOT_CATALOG.maxLocations) break
    if (isRecord(item)) locations.push(normalizeLocation(item, locations))
  }
  return locations
}

function normalizeMics(value: unknown): ShootMic[] {
  const mics = allowedList(value, SHOOT_CATALOG.mics, SHOOT_CATALOG.mics.length)
  return mics.length > 0 ? mics : [SHOOT_CATALOG.defaultMic]
}

function normalizeEquipment(value: unknown): ShootEquipment {
  const raw = asRecord(value)
  return {
    device: oneOf(SHOOT_CATALOG.devices, raw.device, SHOOT_CATALOG.defaultDevice),
    gimbal: raw.gimbal === true,
    tripod: raw.tripod === true,
    mic: normalizeMics(raw.mic),
    windscreen: raw.windscreen === true,
    nd_filters: raw.nd_filters === true,
    light_kit: raw.light_kit === true,
    power_bank: raw.power_bank === true,
    spare_battery: raw.spare_battery === true
  }
}

function normalizeOperators(value: unknown): ShootOperators {
  const raw = asRecord(value)
  const solo = 'solo' in raw ? raw.solo === true : SHOOT_CATALOG.defaultOperators.solo
  const helpers = raw.helper_count == null ? 0 : Math.trunc(numberOr(raw.helper_count, 0))
  return { solo, helper_count: clamp(helpers, [0, 2]) as HelperCount }
}

/** Completes a stored plan. Missing values take their defaults, unknown ones are replaced. */
export function normalizeProduction(value: unknown): Production {
  const raw = asRecord(value)
  const date = typeof raw.date === 'string' ? raw.date.trim() : ''
  return {
    schema_version: SHOOT_CATALOG.schemaVersion,
    date: isValidDate(date) ? date : '',
    city_id: oneOfId(
      SHOOT_CATALOG.cities.map((city) => city.id),
      raw.city_id,
      SHOOT_CATALOG.defaultCity
    ),
    sky: oneOf(SHOOT_CATALOG.sky, raw.sky, SHOOT_CATALOG.defaultSky),
    time_of_day: oneOf(SHOOT_CATALOG.timesOfDay, raw.time_of_day, DEFAULT_TIME_OF_DAY),
    locations: normalizeLocations(raw.locations),
    talent_count: 1,
    talent_minor: raw.talent_minor === true,
    equipment: normalizeEquipment(raw.equipment),
    operators_available: normalizeOperators(raw.operators_available)
  }
}

/** The plan a new script starts with: one studio location, filmed alone. */
export function defaultProduction(): Production {
  return { ...normalizeProduction({}), locations: [createLocation([])] }
}

/** The most help the camera can get: without a plan the creator films alone. */
export function availableOperator(production: Production | undefined): OperatorKind {
  const operators = production?.operators_available ?? {
    solo: SHOOT_CATALOG.defaultOperators.solo,
    helper_count: SHOOT_CATALOG.defaultOperators.helperCount
  }
  if (operators.helper_count >= 2) return 'two_helpers'
  if (operators.helper_count === 1) return 'helper'
  return operators.solo ? 'self' : 'none'
}

const PRESET_IDS = Object.keys(SHOOT_CATALOG.presets) as PresetId[]

function presetAllowedAt(presetId: PresetId, place: ShootPlace): boolean {
  const preset: { places?: readonly string[]; groups: readonly string[] } = SHOOT_CATALOG.presets[presetId]
  return preset.places?.includes(place) === true || preset.groups.includes(placeGroup(place))
}

function operatorRank(kind: OperatorKind): number {
  return SHOOT_CATALOG.operatorKinds.indexOf(kind)
}

function presetFallback(place: ShootPlace): PresetId {
  return place === 'car_parked' ? SHOOT_CATALOG.presetFallback.carParked : SHOOT_CATALOG.presetFallback.default
}

function isSelfie(presetId: PresetId, rig: Rig): boolean {
  return (
    (SHOOT_CATALOG.selfiePresets as readonly string[]).includes(presetId) ||
    (SHOOT_CATALOG.selfieRigs as readonly string[]).includes(rig)
  )
}

type MotionContext = {
  place: ShootPlace
  available: OperatorKind
  avoidSelfie: boolean
  keyframes: number
}

function presetFits(presetId: PresetId, context: MotionContext): boolean {
  const preset = SHOOT_CATALOG.presets[presetId]
  if ('optIn' in preset && preset.optIn) return false
  if (!presetAllowedAt(presetId, context.place)) return false
  if (operatorRank(preset.operator) > operatorRank(context.available)) return false
  return !('keyframes' in preset && preset.keyframes) || context.keyframes > 0
}

function normalizeKeyframe(block: Dictionary): ShootKeyframe | null {
  const time = numberOr(block.t, Number.NaN)
  if (Number.isNaN(time)) return null
  const frame: ShootKeyframe = {}
  for (const [field, limits] of Object.entries(SHOOT_CATALOG.keyframeFields)) {
    const parsed = numberOr(block[field], Number.NaN)
    if (!Number.isNaN(parsed)) frame[field] = clamp(parsed, limits)
  }
  frame.t = clamp(time, SHOOT_CATALOG.keyframeFields.t)
  return frame
}

function normalizeKeyframes(value: unknown): ShootKeyframe[] {
  const frames: ShootKeyframe[] = []
  for (const item of Array.isArray(value) ? value : []) {
    const frame = isRecord(item) ? normalizeKeyframe(item) : null
    if (frame && frames.length < SHOOT_CATALOG.keyframeLimit) frames.push(frame)
  }
  return frames
}

function defaultStabilisation(rig: Rig): Stabilisation {
  return rig === 'gimbal' ? 'gimbal' : SHOOT_CATALOG.defaults.stabilisation
}

function normalizeOperatorKind(value: unknown, presetOperator: OperatorKind, available: OperatorKind): OperatorKind {
  let kind = oneOf(SHOOT_CATALOG.operatorKinds, asRecord(value).kind, presetOperator)
  if (operatorRank(kind) < operatorRank(presetOperator)) kind = presetOperator
  if (operatorRank(kind) > operatorRank(available)) kind = available
  return kind
}

function normalizeMotionParams(value: unknown): ShootMotion['params'] {
  const raw = asRecord(value)
  return {
    distance_m: clamp(numberOr(raw.distance_m, 0), SHOOT_CATALOG.motionLimits.distance_m),
    angle_deg: clamp(numberOr(raw.angle_deg, 0), SHOOT_CATALOG.motionLimits.angle_deg),
    side: oneOf(SHOOT_CATALOG.sides, raw.side, SHOOT_CATALOG.defaults.side)
  }
}

/** Keeps the preset the place, team and keyframes allow; otherwise a static shot. */
function normalizeMotion(value: unknown, place: ShootPlace, context: Omit<MotionContext, 'place' | 'keyframes'>): ShootMotion {
  const raw = asRecord(value)
  const keyframes = normalizeKeyframes(raw.keyframes)
  const requested = oneOf(PRESET_IDS, raw.preset, SHOOT_CATALOG.presetFallback.default)
  const fitting = presetFits(requested, { ...context, place, keyframes: keyframes.length })
    ? requested
    : presetFallback(place)
  const fittingRigs = SHOOT_CATALOG.presets[fitting].rigs as readonly Rig[]
  const requestedRig = oneOf(fittingRigs, raw.rig, first(fittingRigs))
  const selfieRejected = context.avoidSelfie && isSelfie(fitting, requestedRig)
  const presetId = selfieRejected ? presetFallback(place) : fitting
  const chosen = SHOOT_CATALOG.presets[presetId]
  const chosenRigs = chosen.rigs as readonly Rig[]
  const rig = selfieRejected ? first(chosenRigs) : requestedRig
  const kind = normalizeOperatorKind(raw.operator, chosen.operator, context.available)
  const motion: ShootMotion = {
    version: 1,
    preset: presetId,
    params: normalizeMotionParams(raw.params),
    rig,
    operator: { kind, count: SHOOT_CATALOG.operatorHelpers[kind] },
    lens: oneOf(SHOOT_CATALOG.phoneLenses, raw.lens, SHOOT_CATALOG.defaults.lens),
    stabilisation: oneOf(SHOOT_CATALOG.stabilisation, raw.stabilisation, defaultStabilisation(rig))
  }
  if ('keyframes' in chosen && chosen.keyframes) motion.keyframes = keyframes
  return motion
}

const LEGACY_LIGHT_SOURCES: Readonly<Record<string, LightSource>> = SHOOT_CATALOG.legacyLighting

/** Light for a place and time, used when the scene names no usable source. */
function derivedLightSource(group: PlaceGroup, time: TimeOfDay, sky: Sky): LightSource {
  if (group === 'indoor') {
    return time === 'day' ? SHOOT_CATALOG.indoorDayLight : SHOOT_CATALOG.lightByTime.indoor
  }
  const byTime = (SHOOT_CATALOG.lightByTime as Record<string, LightSource | undefined>)[time]
  return byTime ?? SHOOT_CATALOG.lightBySky[sky]
}

function normalizeLight(
  value: unknown,
  group: PlaceGroup,
  time: TimeOfDay,
  sky: Sky,
  legacyLighting: unknown
): Shoot['light'] {
  const raw = asRecord(value)
  const allowed = SHOOT_CATALOG.lightSourcesByGroup[group] as readonly LightSource[]
  const legacyToken = enumToken(legacyLighting)
  const legacySource = Object.hasOwn(LEGACY_LIGHT_SOURCES, legacyToken)
    ? LEGACY_LIGHT_SOURCES[legacyToken]
    : undefined
  const fallback =
    legacySource && allowed.includes(legacySource) ? legacySource : derivedLightSource(group, time, sky)
  const source = oneOf(allowed, raw.source, fallback)
  return {
    source,
    exposure: oneOf(SHOOT_CATALOG.lightExposures, raw.exposure, SHOOT_CATALOG.exposureBySource[source])
  }
}

function normalizeAudio(value: unknown, location: ShootLocation, production: Production | undefined): Shoot['audio'] {
  const raw = asRecord(value)
  const planMics = production?.equipment.mic ?? []
  const mics: readonly ShootMic[] = planMics.length > 0 ? planMics : SHOOT_CATALOG.mics
  const defaultMic = planMics.length > 0 ? first(planMics) : SHOOT_CATALOG.defaultMic
  return {
    capture: oneOf(SHOOT_CATALOG.audioCaptures, raw.capture, SHOOT_CATALOG.defaults.audioCapture),
    mic: oneOf(mics, raw.mic, defaultMic),
    wind: oneOf(SHOOT_CATALOG.wind, raw.wind, SHOOT_CATALOG.defaults.wind),
    noise: oneOf(
      SHOOT_CATALOG.audioNoise,
      raw.noise,
      SHOOT_CATALOG.audioNoiseByLocationNoise[location.noise]
    )
  }
}

function normalizeWardrobeId(value: unknown): string {
  const text = typeof value === 'string' ? value.trim() : ''
  return Array.from(text).slice(0, MAX_WARDROBE_ID).join('')
}

/** A scene without a usable time takes the brief's day time when its place allows it. */
function dayTimeFallback(group: PlaceGroup, production: Production | undefined): TimeOfDay {
  const allowed = SHOOT_CATALOG.timeOfDayByGroup[group] as readonly TimeOfDay[]
  const dayTime = production?.time_of_day
  return dayTime !== undefined && allowed.includes(dayTime) ? dayTime : SHOOT_CATALOG.defaultTimeOfDayByGroup[group]
}

/** Bystanders a plan offers. Featured people need a declaration the brief lacks, so only passers-by at a crowded location. */
function allowedBystanders(production: Production | undefined): Bystanders[] {
  const crowded = production?.locations.some((location) => location.crowd !== SHOOT_CATALOG.defaultCrowd) === true
  return crowded ? ['none', 'incidental'] : ['none']
}

/** A scene's location; without a plan, or with an unknown id, the first location (or a studio). */
function resolveLocation(production: Production | undefined, value: unknown): { location: ShootLocation; id: string } {
  const locations = production?.locations ?? []
  if (locations.length === 0) {
    return {
      location: {
        id: '',
        label: '',
        place: SHOOT_CATALOG.defaultPlace,
        public: false,
        permit_status: 'none_needed',
        noise: SHOOT_CATALOG.defaultNoise,
        crowd: SHOOT_CATALOG.defaultCrowd
      },
      id: ''
    }
  }
  const id = idToken(value)
  const location = locations.find((candidate) => candidate.id === id) ?? first(locations)
  return { location, id: location.id }
}

type DerivedFacts = {
  location: ShootLocation
  time: TimeOfDay
  source: LightSource
  rig: Rig
  operator: OperatorKind
  bystanders: Bystanders
  minor: boolean
  lightKit: boolean
}

/** Plan 2.3: flags that only the server, here, may compute. */
function derivedShootFlags(facts: DerivedFacts): Pick<
  Shoot,
  | 'requires_permit'
  | 'permit_unknown'
  | 'requires_release'
  | 'guardian_consent_required'
  | 'low_light'
  | 'bystander_risk'
> {
  const { location, rig, operator, source, time } = facts
  const outdoor = isOutdoorLocation(location)
  const needsEquipment =
    ['tripod', 'slider', 'fixed_stand'].includes(rig) ||
    operator === 'helper' ||
    operator === 'two_helpers' ||
    ['kit', 'night_street', 'night_practical'].includes(source)
  const night = time === 'night' || time === 'blue_hour'
  return {
    requires_permit:
      outdoor && needsEquipment && location.permit_status !== 'granted' && location.permit_status !== 'none_needed',
    permit_unknown: outdoor && location.permit_status === 'unknown',
    requires_release: facts.bystanders === 'featured' || facts.minor,
    guardian_consent_required: facts.minor && location.public,
    low_light: night && !facts.lightKit && source !== 'night_practical',
    bystander_risk: location.crowd === 'busy' || location.public
  }
}

/**
 * A scene's shoot block checked against the plan. `sceneLighting` is the
 * scene's old `lighting` token, which still maps to a light source.
 */
export function normalizeShoot(value: unknown, production: Production | undefined, sceneLighting?: unknown): Shoot {
  const raw = asRecord(value)
  const { location, id: locationId } = resolveLocation(production, raw.location_id)
  const group = placeGroup(location.place)
  const timeOptions = SHOOT_CATALOG.timeOfDayByGroup[group] as readonly TimeOfDay[]
  const time = oneOf(timeOptions, raw.time_of_day, dayTimeFallback(group, production))
  const sky = production?.sky ?? SHOOT_CATALOG.defaultSky
  const light = normalizeLight(raw.light, group, time, sky, sceneLighting)
  const subjects = asRecord(raw.subjects)
  const bystanders = oneOf(allowedBystanders(production), subjects.bystanders, SHOOT_CATALOG.defaults.bystanders)
  const minor = subjects.minor_present === true || production?.talent_minor === true
  const motion = normalizeMotion(raw.motion, location.place, {
    available: availableOperator(production),
    avoidSelfie: bystanders === 'featured' || location.crowd === 'busy'
  })
  const shoot: Shoot = {
    location_id: locationId,
    time_of_day: time,
    light,
    motion,
    audio: normalizeAudio(raw.audio, location, production),
    subjects: { count: 1, bystanders, minor_present: minor },
    coverage: oneOf(SHOOT_CATALOG.coverage, raw.coverage, SHOOT_CATALOG.defaults.coverage),
    hazards: allowedList(raw.hazards, SHOOT_CATALOG.hazards, MAX_HAZARDS).filter(
      (hazard): hazard is Hazard => hazard !== 'none'
    ),
    ...derivedShootFlags({
      location,
      time,
      source: light.source,
      rig: motion.rig,
      operator: motion.operator.kind,
      bystanders,
      minor,
      lightKit: production?.equipment.light_kit === true
    })
  }
  const wardrobe = normalizeWardrobeId(raw.wardrobe_id)
  if (wardrobe) shoot.wardrobe_id = wardrobe
  return shoot
}

/** Equipment the brief offers as on/off toggles. The microphone is a separate single choice. */
export const EQUIPMENT_FLAGS = ['gimbal', 'tripod', 'windscreen', 'light_kit', 'power_bank'] as const
export type EquipmentFlag = (typeof EQUIPMENT_FLAGS)[number]

export function withEquipment(equipment: ShootEquipment, flag: EquipmentFlag, on: boolean): ShootEquipment {
  return { ...equipment, [flag]: on }
}

/** The microphone the creator films with: one choice, which the scenes then use. */
export function withMicrophone(equipment: ShootEquipment, mic: ShootMic): ShootEquipment {
  return { ...equipment, mic: [mic] }
}

/** The team chips: the creator plus up to two helpers. */
export function teamOperators(helperCount: HelperCount): ShootOperators {
  return { solo: true, helper_count: helperCount }
}

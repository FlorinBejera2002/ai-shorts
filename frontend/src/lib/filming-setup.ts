import type { CameraSceneInput } from './camera-visualization'

/*
 * A script stores the intended shot. Where the camera goes is computed here
 * from the equipment and format, so changing either never rewrites the script.
 */

export const FILMING_DEVICES = ['phone', 'camera', 'pocket', 'action', 'webcam'] as const
export const FILMING_FORMATS = ['9:16', '16:9', '1:1', '4:5'] as const
export const PHONE_LENSES = ['auto', 'front', '0.5x', '1x', '2x', 'tele'] as const
export const CAMERA_SENSORS = ['full_frame', 'aps_c', 'mft', 'one_inch'] as const
export const CAMERA_FOCAL_LENGTHS = [10, 12, 16, 20, 24, 28, 35, 50, 70, 85, 100, 135] as const

/** Who shows the shot in the 3D studio. */
export const PRESENTERS = ['ana', 'radu'] as const
/** A private space, or outdoors and public places, which need their own checks. */
export const FILMING_PLACES = ['private', 'public'] as const

export type FilmingDevice = (typeof FILMING_DEVICES)[number]
export type FilmingFormat = (typeof FILMING_FORMATS)[number]
export type PhoneLens = (typeof PHONE_LENSES)[number]
export type CameraSensor = (typeof CAMERA_SENSORS)[number]
export type Presenter = (typeof PRESENTERS)[number]
export type FilmingPlace = (typeof FILMING_PLACES)[number]

export type FilmingSetup = {
  device: FilmingDevice
  format: FilmingFormat
  phoneLens: PhoneLens
  sensor: CameraSensor
  focalLength: number
  presenter: Presenter
  place: FilmingPlace
}

export const DEFAULT_FILMING_SETUP: FilmingSetup = {
  device: 'phone',
  format: '9:16',
  phoneLens: 'auto',
  sensor: 'aps_c',
  focalLength: 35,
  presenter: 'ana',
  place: 'private'
}

const FULL_FRAME_WIDTH = 36
const SENSOR_WIDTHS: Record<CameraSensor, number> = {
  full_frame: FULL_FRAME_WIDTH,
  aps_c: 23.5,
  mft: 17.3,
  one_inch: 13.2
}
/** Full-frame equivalent focal lengths. */
const PHONE_FOCAL_LENGTHS: Record<Exclude<PhoneLens, 'auto'>, number> = {
  front: 24,
  '0.5x': 13,
  '1x': 24,
  '2x': 48,
  tele: 100
}
const FIXED_FOCAL_LENGTHS = { pocket: 20, action: 16, webcam: 27 }

export const SHOT_IDS = [
  'direct',
  'close',
  'three_quarter',
  'interview',
  'low',
  'high',
  'hands',
  'product',
  'detail',
  'overhead',
  'over_shoulder',
  'context',
  'walk_in',
  'selfie'
] as const
export type ShotId = (typeof SHOT_IDS)[number]

export const SCENE_ROLES = [
  'hook',
  'context',
  'explanation',
  'demonstration',
  'proof',
  'emotion',
  'cta'
] as const
export type SceneRole = (typeof SCENE_ROLES)[number]

export type SubjectPose = 'rest' | 'talk' | 'hold' | 'table'

type Shot = {
  /** Height of the scene visible in the frame, in metres. */
  visibleHeight: number
  /** Degrees around the target; 0 is in front of the person, 180 behind. */
  yaw: number
  /** Degrees the camera looks down. Omitted: the camera sits at `cameraHeight`. */
  tilt?: number
  cameraHeight?: number
  /** Point the frame is centred on; omitted shots place the eyes in the upper third. */
  target?: [number, number, number]
  phoneLens: '1x' | '2x' | 'front'
  minDistance: number
  maxDistance?: number
  pose: SubjectPose
  /** `walk_in` starts further away, where this much of the scene is visible. */
  startVisibleHeight?: number
}

const EYE_HEIGHT = 1.58
/** Distance from the eyes to the frame centre, as a share of the visible height. */
const EYE_OFFSET = 0.14
/** Closer than this, every lens distorts a face. */
const FACE_DISTANCE = 0.5
/** A camera indoors cannot hang higher; a longer lens then films a tighter frame. */
const CEILING_HEIGHT = 2.55
const TABLE_TARGET: [number, number, number] = [0, 0.78, -0.45]

const SHOTS: Record<ShotId, Shot> = {
  direct: { visibleHeight: 0.8, yaw: 0, phoneLens: '2x', minDistance: FACE_DISTANCE, pose: 'talk' },
  close: { visibleHeight: 0.55, yaw: 0, phoneLens: '2x', minDistance: FACE_DISTANCE, pose: 'rest' },
  three_quarter: { visibleHeight: 1.1, yaw: 28, phoneLens: '2x', minDistance: FACE_DISTANCE, pose: 'talk' },
  interview: { visibleHeight: 0.95, yaw: 40, phoneLens: '2x', minDistance: FACE_DISTANCE, pose: 'rest' },
  low: { visibleHeight: 1.1, yaw: 0, tilt: -8, phoneLens: '2x', minDistance: FACE_DISTANCE, pose: 'rest' },
  high: { visibleHeight: 0.95, yaw: 0, tilt: 10, phoneLens: '2x', minDistance: FACE_DISTANCE, pose: 'rest' },
  hands: { visibleHeight: 1.3, yaw: 0, cameraHeight: 1.4, phoneLens: '1x', minDistance: FACE_DISTANCE, pose: 'talk' },
  product: { visibleHeight: 0.9, yaw: 18, phoneLens: '2x', minDistance: FACE_DISTANCE, pose: 'hold' },
  detail: { visibleHeight: 0.4, yaw: 20, tilt: 25, target: [0, 0.91, -0.48], phoneLens: '2x', minDistance: 0.2, pose: 'table' },
  overhead: { visibleHeight: 0.8, yaw: 180, tilt: 88, target: TABLE_TARGET, phoneLens: '1x', minDistance: 0.4, pose: 'table' },
  over_shoulder: { visibleHeight: 1.1, yaw: 228, tilt: 30, target: [0, 0.98, -0.4], phoneLens: '2x', minDistance: 1.3, pose: 'table' },
  context: { visibleHeight: 2.4, yaw: 0, cameraHeight: 1.1, target: [0, 0.86, 0], phoneLens: '1x', minDistance: FACE_DISTANCE, pose: 'rest' },
  walk_in: { visibleHeight: 0.8, startVisibleHeight: 1.6, yaw: 0, phoneLens: '1x', minDistance: FACE_DISTANCE, pose: 'rest' },
  selfie: { visibleHeight: 0.8, yaw: 0, tilt: 8, phoneLens: 'front', minDistance: 0.4, maxDistance: 0.65, pose: 'rest' }
}

const WEBCAM_SHOTS: readonly ShotId[] = ['direct', 'close', 'three_quarter', 'hands', 'product']

/** Shots the equipment can film; the current choice always stays available. */
export function availableShots(device: FilmingDevice, current?: ShotId): ShotId[] {
  if (device !== 'webcam') return [...SHOT_IDS]
  return SHOT_IDS.filter((id) => WEBCAM_SHOTS.includes(id) || id === current)
}

function oneOf<T extends string>(options: readonly T[], value: unknown, fallback: T): T {
  return options.find((option) => option === value) ?? fallback
}

/** Completes stored values, so scripts saved before this setting still open. */
export function normalizeFilmingSetup(value: unknown): FilmingSetup {
  const input = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>
  const defaults = DEFAULT_FILMING_SETUP
  const focalLength = input.focalLength
  return {
    device: oneOf(FILMING_DEVICES, input.device, defaults.device),
    format: oneOf(FILMING_FORMATS, input.format, defaults.format),
    phoneLens: oneOf(PHONE_LENSES, input.phoneLens, defaults.phoneLens),
    sensor: oneOf(CAMERA_SENSORS, input.sensor, defaults.sensor),
    focalLength:
      typeof focalLength === 'number' && focalLength >= 8 && focalLength <= 200
        ? focalLength
        : defaults.focalLength,
    presenter: oneOf(PRESENTERS, input.presenter, defaults.presenter),
    place: oneOf(FILMING_PLACES, input.place, defaults.place)
  }
}

type ShotSource = {
  shot?: string
  shot_type?: string
  camera_angle?: string
  camera_yaw?: number
}

/** Scripts written before the shot library described the camera in free text. */
export function resolveShot(scene: ShotSource): ShotId {
  const stored = SHOT_IDS.find((id) => id === scene.shot)
  if (stored) return stored
  const description = `${scene.shot_type ?? ''} ${scene.camera_angle ?? ''}`
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
  if (/overhead|top down|bird/.test(description)) return 'overhead'
  if (/over the shoulder|over shoulder/.test(description)) return 'over_shoulder'
  if (/detail|macro/.test(description)) return 'detail'
  if (/low angle/.test(description)) return 'low'
  if (/high angle/.test(description)) return 'high'
  if (/wide|full body/.test(description)) return 'context'
  if (Math.abs(scene.camera_yaw ?? 0) >= 15) return 'three_quarter'
  if (/medium close/.test(description)) return 'direct'
  if (/close/.test(description)) return 'close'
  if (/medium/.test(description)) return 'hands'
  return 'direct'
}

function formatAspect(format: FilmingFormat) {
  const [width, height] = format.split(':').map(Number) as [number, number]
  return width / height
}

/** The phone lens in use; `auto` picks the one that suits the shot. */
export function activePhoneLens(shot: ShotId, setup: FilmingSetup): Exclude<PhoneLens, 'auto'> {
  return setup.phoneLens === 'auto' ? SHOTS[shot].phoneLens : setup.phoneLens
}

function optics(shot: ShotId, setup: FilmingSetup) {
  const aspect = formatAspect(setup.format)
  const sensorWidth =
    setup.device === 'camera' ? SENSOR_WIDTHS[setup.sensor] : FULL_FRAME_WIDTH
  const focalLength =
    setup.device === 'camera'
      ? setup.focalLength
      : setup.device === 'phone'
        ? PHONE_FOCAL_LENGTHS[activePhoneLens(shot, setup)]
        : FIXED_FOCAL_LENGTHS[setup.device]
  // Video uses the 16:9 area of the sensor. Portrait formats turn the device,
  // except a webcam, whose landscape picture is cropped.
  const shortSide = (sensorWidth * 9) / 16
  const turned = setup.device !== 'webcam' && aspect < 1
  return {
    aspect,
    focalLength,
    frameHeight: turned ? Math.min(sensorWidth, shortSide / aspect) : shortSide
  }
}

function distanceToCeiling({ tilt = 0, target }: Shot) {
  if (tilt <= 0) return Number.POSITIVE_INFINITY
  return (CEILING_HEIGHT - (target?.[1] ?? EYE_HEIGHT)) / Math.sin((tilt * Math.PI) / 180)
}

export type CameraPlacement = {
  /** From the lens to the point it is aimed at, in metres. */
  distance: number
  height: number
  yaw: number
  scene: CameraSceneInput
}

export type CameraPlacementOptions = {
  /** Indoors the ceiling limits tilted shots. Outdoors and in the studio's own set there is none to hit. */
  indoor?: boolean
}

/** Places the camera that films `shot` with the given equipment and format. */
export function placeCamera(
  shotId: ShotId,
  setup: FilmingSetup,
  { indoor = true }: CameraPlacementOptions = {}
): CameraPlacement {
  const shot = SHOTS[shotId]
  const { aspect, focalLength, frameHeight } = optics(shotId, setup)
  const distanceFor = (visibleHeight: number) => (visibleHeight * focalLength) / frameHeight
  const distance = Math.min(
    shot.maxDistance ?? Number.POSITIVE_INFINITY,
    indoor ? distanceToCeiling(shot) : Number.POSITIVE_INFINITY,
    Math.max(shot.minDistance, distanceFor(shot.visibleHeight))
  )
  const visibleHeight = (distance * frameHeight) / focalLength
  const target = shot.target ?? [0, EYE_HEIGHT - EYE_OFFSET * visibleHeight, 0]
  const rise =
    shot.tilt === undefined
      ? (shot.cameraHeight ?? EYE_HEIGHT) - target[1]
      : distance * Math.sin((shot.tilt * Math.PI) / 180)
  const height = Math.max(0.1, target[1] + rise)
  const horizontal = Math.sqrt(Math.max(0, distance ** 2 - (height - target[1]) ** 2))

  return {
    distance,
    height,
    yaw: shot.yaw,
    scene: {
      camera_height: height,
      camera_distance: horizontal,
      camera_yaw: shot.yaw,
      camera_pitch: 0,
      lens_mm: focalLength,
      aim_offset: target,
      frame_height_mm: frameHeight,
      frame_aspect: aspect,
      subject_position: [0, 0, 0],
      subject_approach: shot.startVisibleHeight
        ? Math.max(0, distanceFor(shot.startVisibleHeight) - distance)
        : 0,
      subject_pose: shot.pose,
      camera_device: setup.device,
      presenter: setup.presenter
    }
  }
}

/**
 * Starting estimate for conversational speech. No measured Romanian rate was
 * found; replace it once it is calibrated on the app's own word timings.
 */
export const SPOKEN_WORDS_PER_SECOND = 2.3

export function spokenSeconds(dialogue: string) {
  const words = dialogue.match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu)?.length ?? 0
  return Math.ceil(words / SPOKEN_WORDS_PER_SECOND)
}

import type { FilmingDevice, Presenter, SubjectPose } from './filming-setup'
import type { LightSource } from './shoot'

export type CameraViewMode = 'director' | 'camera' | 'top'
export type CameraMovementType =
  | 'static'
  | 'pan'
  | 'tilt'
  | 'zoom'
  | 'dolly'
  | 'track'
  | 'handheld'
export type CameraMovementDirection =
  | 'none'
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'in'
  | 'out'

export type Vec3 = {
  x: number
  y: number
  z: number
}

export type CameraSceneInput = {
  camera_height?: unknown
  camera_distance?: unknown
  camera_yaw?: unknown
  camera_pitch?: unknown
  lens_mm?: unknown
  subject_position?: unknown
  camera_movement?: unknown
  camera_movement_type?: unknown
  camera_movement_direction?: unknown
  lighting?: unknown
  /** The shoot plan's light source. Only scenes with a shoot plan carry one. */
  light_source?: LightSource
  camera_pan_offset?: unknown
  camera_tilt_offset?: unknown
  lens_scale?: unknown
  /** Point the camera frames, relative to the subject's position. */
  aim_offset?: [number, number, number]
  /** Sensor area used along the frame's vertical side, on the lens's scale. */
  frame_height_mm?: number
  frame_aspect?: number
  /** Metres the subject walks towards a fixed camera during the scene. */
  subject_approach?: number
  /** Metres the camera slides sideways while still aiming at the subject (a track). */
  camera_lateral_offset?: unknown
  /** A scene with a shoot plan slides its camera on a track; a legacy scene moves its subject instead. */
  track_moves_camera?: unknown
  subject_advance?: number
  subject_pose?: SubjectPose
  camera_device?: FilmingDevice
  presenter?: Presenter
}

export type NormalizedCameraScene = {
  cameraHeight: number
  cameraDistance: number
  cameraYaw: number
  cameraPitch: number
  lensMm: number
  subjectPosition: Vec3
  cameraMovement: string
  cameraMovementType: CameraMovementType
  cameraMovementDirection: CameraMovementDirection
  lighting: string
  /** Set for scenes with a shoot plan; the legacy `lighting` text is used otherwise. */
  lightSource: LightSource | undefined
  cameraPanOffset: number
  cameraTiltOffset: number
  lensScale: number
  aimOffset: Vec3
  frameHeightMm: number
  frameAspect: number
  /** How far the subject still is from its mark. */
  subjectAdvance: number
  /** Metres the camera sits to the right of its framed position. */
  cameraLateralOffset: number
  pose: SubjectPose
  device: FilmingDevice
  presenter: Presenter
}

export type CameraPose = {
  position: Vec3
  forward: Vec3
  right: Vec3
  up: Vec3
  aimPoint: Vec3
}

export type StudioLight = {
  position: Vec3
  /** Strength of the main light, the room light and the edge light. */
  key: number
  fill: number
  rim: number
}

export type CameraVisualization = {
  scene: NormalizedCameraScene
  camera: CameraPose
  horizontalFov: number
  verticalFov: number
  light: StudioLight
}

export const CAMERA_LIMITS = {
  height: { min: 0.1, max: 2.6, fallback: 1.55 },
  distance: { min: 0, max: 60, fallback: 1.8 },
  yaw: { min: -360, max: 360, fallback: 0 },
  pitch: { min: -25, max: 25, fallback: 0 },
  subjectX: { min: -3, max: 3, fallback: 0 },
  subjectY: { min: 0, max: 2.5, fallback: 0 },
  subjectZ: { min: -3, max: 5, fallback: 0 }
} as const

export const CAMERA_MOVEMENT_TYPES = [
  'static',
  'pan',
  'tilt',
  'zoom',
  'dolly',
  'track',
  'handheld'
] as const satisfies readonly CameraMovementType[]
export const CAMERA_MOVEMENT_DIRECTIONS = [
  'none',
  'left',
  'right',
  'up',
  'down',
  'in',
  'out'
] as const satisfies readonly CameraMovementDirection[]

const ALLOWED_MOVEMENT_DIRECTIONS: Record<
  CameraMovementType,
  readonly CameraMovementDirection[]
> = {
  static: ['none'],
  pan: ['left', 'right'],
  tilt: ['up', 'down'],
  zoom: ['in', 'out'],
  dolly: ['in', 'out'],
  track: ['left', 'right'],
  handheld: ['none']
}

const WORLD_UP: Vec3 = { x: 0, y: 1, z: 0 }
const LENS_LIMITS = { min: 8, max: 250, fallback: 35 }
/** Full-frame 16:9 video. */
const DEFAULT_FRAME = { heightMm: 20.25, aspect: 16 / 9 }
const PAN_LIMITS = { min: -20, max: 20, fallback: 0 }
const TILT_LIMITS = { min: -12, max: 12, fallback: 0 }
const LENS_SCALE_LIMITS = { min: 0.75, max: 1.35, fallback: 1 }

function finiteNumber(value: unknown, fallback: number) {
  if (typeof value === 'boolean' || value === null || value === '') {
    return fallback
  }
  try {
    const parsed = typeof value === 'number' ? value : Number(value)
    return Number.isFinite(parsed) ? parsed : fallback
  } catch {
    return fallback
  }
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function clampInput(
  value: unknown,
  limits: { min: number; max: number; fallback: number }
) {
  return clamp(finiteNumber(value, limits.fallback), limits.min, limits.max)
}

function normalizeMovementType(value: unknown): CameraMovementType {
  const candidate = typeof value === 'string' ? value.trim().toLowerCase() : ''
  return (
    CAMERA_MOVEMENT_TYPES.find((movementType) => movementType === candidate) ??
    'static'
  )
}

function normalizeMovementDirection(
  value: unknown,
  movementType: CameraMovementType
): CameraMovementDirection {
  const candidate = typeof value === 'string' ? value.trim().toLowerCase() : ''
  const direction =
    CAMERA_MOVEMENT_DIRECTIONS.find((item) => item === candidate) ?? 'none'
  return ALLOWED_MOVEMENT_DIRECTIONS[movementType].includes(direction)
    ? direction
    : 'none'
}

export function normalizeCameraScene(
  scene: CameraSceneInput
): NormalizedCameraScene {
  const sourcePosition = Array.isArray(scene.subject_position)
    ? scene.subject_position
    : []
  const movementType = normalizeMovementType(scene.camera_movement_type)

  return {
    cameraHeight: clampInput(scene.camera_height, CAMERA_LIMITS.height),
    cameraDistance: clampInput(scene.camera_distance, CAMERA_LIMITS.distance),
    cameraYaw: clampInput(scene.camera_yaw, CAMERA_LIMITS.yaw),
    cameraPitch: clampInput(scene.camera_pitch, CAMERA_LIMITS.pitch),
    lensMm: clampInput(scene.lens_mm, LENS_LIMITS),
    subjectPosition: {
      x: clampInput(sourcePosition[0], CAMERA_LIMITS.subjectX),
      y: clampInput(sourcePosition[1], CAMERA_LIMITS.subjectY),
      z: clampInput(sourcePosition[2], CAMERA_LIMITS.subjectZ)
    },
    cameraMovement:
      (typeof scene.camera_movement === 'string'
        ? scene.camera_movement.trim()
        : '') || 'Static',
    cameraMovementType: movementType,
    cameraMovementDirection: normalizeMovementDirection(
      scene.camera_movement_direction,
      movementType
    ),
    lighting:
      (typeof scene.lighting === 'string'
        ? scene.lighting.trim().toLowerCase()
        : '') || 'soft_key_left',
    lightSource: isLightSource(scene.light_source) ? scene.light_source : undefined,
    cameraPanOffset: clampInput(scene.camera_pan_offset, PAN_LIMITS),
    cameraTiltOffset: clampInput(scene.camera_tilt_offset, TILT_LIMITS),
    lensScale: clampInput(scene.lens_scale, LENS_SCALE_LIMITS),
    aimOffset: {
      x: finiteNumber(scene.aim_offset?.[0], 0),
      y: finiteNumber(scene.aim_offset?.[1], 1.38),
      z: finiteNumber(scene.aim_offset?.[2], 0)
    },
    frameHeightMm: Math.max(1, finiteNumber(scene.frame_height_mm, DEFAULT_FRAME.heightMm)),
    frameAspect: Math.max(0.1, finiteNumber(scene.frame_aspect, DEFAULT_FRAME.aspect)),
    subjectAdvance: Math.max(0, finiteNumber(scene.subject_advance, scene.subject_approach ?? 0)),
    cameraLateralOffset: finiteNumber(scene.camera_lateral_offset, 0),
    pose: scene.subject_pose ?? 'rest',
    device: scene.camera_device ?? 'phone',
    presenter: scene.presenter ?? 'ana'
  }
}

/** Field of view of the recorded frame, whatever the sensor and orientation. */
function frameFov(scene: NormalizedCameraScene) {
  const halfHeight =
    scene.frameHeightMm / (2 * scene.lensMm * scene.lensScale)
  return {
    horizontal: radiansToDegrees(2 * Math.atan(halfHeight * scene.frameAspect)),
    vertical: radiansToDegrees(2 * Math.atan(halfHeight))
  }
}

export function createCameraPose(
  input: CameraSceneInput | NormalizedCameraScene
): CameraPose {
  const scene = 'cameraHeight' in input ? input : normalizeCameraScene(input)
  const yaw = degreesToRadians(scene.cameraYaw)
  const pitch = degreesToRadians(scene.cameraPitch + scene.cameraTiltOffset)
  const subject = scene.subjectPosition
  const aimPoint = add(subject, scene.aimOffset)
  const framedPosition = {
    x: aimPoint.x + Math.sin(yaw) * scene.cameraDistance,
    y: scene.cameraHeight,
    z: aimPoint.z - Math.cos(yaw) * scene.cameraDistance
  }
  // A track slides the camera along its own right-hand axis; the aim stays on the subject.
  const position = add(
    framedPosition,
    scale(lookAtPose(framedPosition, aimPoint).right, scene.cameraLateralOffset)
  )
  const base = lookAtPose(position, aimPoint)
  const horizontalForward = normalize(
    rotateAroundAxis(
      base.forward,
      WORLD_UP,
      degreesToRadians(scene.cameraPanOffset)
    ),
    base.forward
  )
  const right = normalize(cross(WORLD_UP, horizontalForward), base.right)
  const horizontalUp = normalize(cross(horizontalForward, right), base.up)
  const forward = normalize(
    add(
      scale(horizontalForward, Math.cos(pitch)),
      scale(horizontalUp, Math.sin(pitch))
    ),
    horizontalForward
  )
  const up = normalize(cross(forward, right), horizontalUp)

  return {
    position,
    forward,
    right,
    up,
    aimPoint
  }
}

export function applyCameraMovement(
  input: CameraSceneInput,
  progress: number
): CameraSceneInput {
  const scene = normalizeCameraScene(input)
  // Directed moves advance from their starting pose to their ending pose.
  // Only handheld shake oscillates; a pan/dolly/tilt must not reverse halfway.
  const normalizedProgress = clamp(finiteNumber(progress, 0), 0, 1)
  const directedProgress = normalizedProgress
  const detailWave = Math.sin(normalizedProgress * Math.PI * 6)
  let distance = scene.cameraDistance
  let panOffset = 0
  let tiltOffset = 0
  let lensScale = 1
  let lateralOffset = 0
  const subject = { ...scene.subjectPosition }
  const direction = scene.cameraMovementDirection

  switch (scene.cameraMovementType) {
    case 'pan':
      if (direction === 'left' || direction === 'right') {
        panOffset += directedProgress * 8 * (direction === 'left' ? -1 : 1)
      }
      break
    case 'tilt':
      if (direction === 'up' || direction === 'down') {
        tiltOffset += directedProgress * 5 * (direction === 'down' ? -1 : 1)
      }
      break
    case 'dolly':
      if (direction === 'in' || direction === 'out') {
        distance *= 1 - directedProgress * 0.12 * (direction === 'out' ? -1 : 1)
      }
      break
    case 'zoom':
      if (direction === 'in' || direction === 'out') {
        lensScale *=
          1 + directedProgress * 0.12 * (direction === 'out' ? -1 : 1)
      }
      break
    case 'track':
      if (direction === 'left' || direction === 'right') {
        const slide = directedProgress * 0.28 * (direction === 'left' ? -1 : 1)
        if (input.track_moves_camera === true) lateralOffset += slide
        else subject.x += slide
      }
      break
    case 'handheld':
      panOffset += detailWave * 1.3
      tiltOffset += Math.sin(normalizedProgress * Math.PI * 10) * 0.8
      break
    case 'static':
      break
  }

  return {
    ...input,
    subject_advance: (input.subject_approach ?? 0) * (1 - directedProgress),
    camera_height: scene.cameraHeight,
    camera_distance: distance,
    camera_yaw: scene.cameraYaw,
    camera_pitch: scene.cameraPitch,
    lens_mm: scene.lensMm,
    subject_position: [subject.x, subject.y, subject.z],
    camera_movement: scene.cameraMovement,
    camera_movement_type: scene.cameraMovementType,
    camera_movement_direction: scene.cameraMovementDirection,
    lighting: scene.lighting,
    camera_pan_offset: panOffset,
    camera_tilt_offset: tiltOffset,
    camera_lateral_offset: lateralOffset,
    lens_scale: lensScale
  }
}

export function projectCameraSceneAtElapsed(
  input: CameraSceneInput,
  elapsedSeconds: number,
  sceneStartSeconds: number,
  durationSeconds: number
): CameraSceneInput {
  const duration = Math.max(0.001, finiteNumber(durationSeconds, 1))
  const progress = clamp(
    (finiteNumber(elapsedSeconds, 0) - finiteNumber(sceneStartSeconds, 0)) /
      duration,
    0,
    1
  )
  return applyCameraMovement(input, progress)
}

/** Everything the 3D studio needs to film a scene. */
export function buildCameraVisualization(input: CameraSceneInput): CameraVisualization {
  const scene = normalizeCameraScene(input)
  const { horizontal, vertical } = frameFov(scene)
  return {
    scene,
    camera: createCameraPose(scene),
    horizontalFov: horizontal,
    verticalFov: vertical,
    light: studioLight(scene)
  }
}

/** Where a point lands in the recorded frame: 0 to 1 from its top left corner. */
export function projectToFrame(
  point: Vec3,
  { camera, horizontalFov, verticalFov }: Pick<CameraVisualization, 'camera' | 'horizontalFov' | 'verticalFov'>
) {
  const relative = subtract(point, camera.position)
  const depth = dot(relative, camera.forward)
  const along = (axis: Vec3, fov: number) =>
    dot(relative, axis) / (2 * depth * Math.tan(degreesToRadians(fov) / 2))
  return {
    x: 0.5 + along(camera.right, horizontalFov),
    y: 0.5 - along(camera.up, verticalFov),
    depth
  }
}

type StudioLightSide = 'left' | 'right' | 'back' | 'flat' | 'top'

/** The old lighting tokens of scripts, each with the side its key light comes from. */
const LEGACY_LIGHT_SIDES: Readonly<Record<string, StudioLightSide>> = {
  soft_key_left: 'left',
  product_softbox: 'left',
  window_right: 'right',
  dramatic_backlight: 'back',
  flat_daylight: 'flat'
}

/**
 * Every shoot light source, explicitly. Outdoor sources have no softbox of their
 * own: the sun is placed from the scene's sun relation, so these sides are the
 * stand-in position the studio uses when the scene is drawn as a studio.
 */
const LIGHT_SOURCE_SIDES: Readonly<Record<LightSource, StudioLightSide>> = {
  kit: 'left',
  window: 'right',
  mixed: 'left',
  sun_direct: 'top',
  sky_overcast: 'flat',
  sky_open_shade: 'flat',
  golden: 'back',
  blue: 'flat',
  night_street: 'left',
  night_practical: 'left'
}

function isLightSource(value: unknown): value is LightSource {
  return typeof value === 'string' && Object.hasOwn(LIGHT_SOURCE_SIDES, value)
}

/**
 * A shoot plan's light source places the light. Otherwise the legacy tokens map
 * explicitly, and free text of older scripts is matched by its words; anything
 * else keeps the left key light, as those scripts always rendered.
 */
function studioLightSide(lighting: string, lightSource: LightSource | undefined): StudioLightSide {
  if (lightSource) return LIGHT_SOURCE_SIDES[lightSource]
  if (Object.hasOwn(LEGACY_LIGHT_SIDES, lighting)) return LEGACY_LIGHT_SIDES[lighting] as StudioLightSide
  if (lighting.includes('back')) return 'back'
  if (lighting.includes('right')) return 'right'
  if (lighting.includes('flat')) return 'flat'
  return 'left'
}

/** The lens direction in degrees, as createCameraPose turns a yaw into a forward vector. */
export function lensYawOf(forward: Vec3): number {
  return radiansToDegrees(Math.atan2(-forward.x, forward.z))
}

function studioLight(scene: NormalizedCameraScene): StudioLight {
  const light = (x: number, y: number, z: number, key: number, fill: number, rim: number) => ({
    position: add(scene.subjectPosition, { x, y, z }),
    key,
    fill,
    rim
  })
  switch (studioLightSide(scene.lighting, scene.lightSource)) {
    case 'back':
      return light(0.9, 2.5, 1.35, 46, 0.42, 4)
    case 'right':
      return light(1.8, 2.5, -2.1, 36, 0.75, 10)
    case 'flat':
      return light(0.3, 2.7, -2.6, 24, 1.15, 6)
    case 'top':
      return light(0, 4.2, -0.8, 30, 0.9, 6)
    case 'left':
      return light(-1.8, 2.5, -2.1, 38, 0.75, 13)
  }
}

function lookAtPose(position: Vec3, aimPoint: Vec3): CameraPose {
  const forward = normalize(subtract(aimPoint, position), { x: 0, y: 0, z: 1 })
  const right = normalize(cross(WORLD_UP, forward), { x: 1, y: 0, z: 0 })
  const up = normalize(cross(forward, right), WORLD_UP)
  return { position, forward, right, up, aimPoint }
}

function add(left: Vec3, right: Vec3): Vec3 {
  return {
    x: left.x + right.x,
    y: left.y + right.y,
    z: left.z + right.z
  }
}

function subtract(left: Vec3, right: Vec3): Vec3 {
  return {
    x: left.x - right.x,
    y: left.y - right.y,
    z: left.z - right.z
  }
}

function scale(vector: Vec3, amount: number): Vec3 {
  return {
    x: vector.x * amount,
    y: vector.y * amount,
    z: vector.z * amount
  }
}

function dot(left: Vec3, right: Vec3) {
  return left.x * right.x + left.y * right.y + left.z * right.z
}

function cross(left: Vec3, right: Vec3): Vec3 {
  return {
    x: left.y * right.z - left.z * right.y,
    y: left.z * right.x - left.x * right.z,
    z: left.x * right.y - left.y * right.x
  }
}

function rotateAroundAxis(vector: Vec3, axis: Vec3, angle: number): Vec3 {
  const normalizedAxis = normalize(axis, WORLD_UP)
  const cosine = Math.cos(angle)
  const sine = Math.sin(angle)
  return add(
    add(scale(vector, cosine), scale(cross(normalizedAxis, vector), sine)),
    scale(normalizedAxis, dot(normalizedAxis, vector) * (1 - cosine))
  )
}

function length(vector: Vec3) {
  return Math.hypot(vector.x, vector.y, vector.z)
}

function normalize(vector: Vec3, fallback: Vec3): Vec3 {
  const size = length(vector)
  return size > 1e-9 ? scale(vector, 1 / size) : fallback
}

function degreesToRadians(degrees: number) {
  return (degrees * Math.PI) / 180
}

function radiansToDegrees(radians: number) {
  return (radians * 180) / Math.PI
}

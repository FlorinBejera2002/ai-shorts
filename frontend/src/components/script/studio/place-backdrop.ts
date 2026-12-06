import {
  Color,
  DirectionalLight,
  EquirectangularReflectionMapping,
  Group,
  Mesh,
  type MeshBasicMaterial,
  type DataTexture,
  PlaneGeometry,
  PMREMGenerator,
  ShadowMaterial,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  Vector3,
  type WebGLRenderer,
  type WebGLRenderTarget
} from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { GroundedSkybox } from 'three/addons/objects/GroundedSkybox.js'
import {
  type CoachPlace,
  type PlaceMood,
  brightestColumnShare,
  captureOffset,
  columnAngle,
  directorReach,
  keyLightAngle,
  photoHasSun,
  placeExposure,
  placeMood,
  placeProjection,
  placeTurn,
  pictureGain,
  pictureTint,
  shadowElevation,
  photoTurn,
  placeFiles,
  recordedSunAngle,
  recordedSunElevation,
  sunDirection
} from '@/lib/coach-place'
import type { TimeOfDay } from '@/lib/shoot'
import type { EnvironmentLighting } from './environments/environment-lighting'

/** Photos kept in memory; the least recently shown one is freed first. */
const CACHED_PHOTOS = 3
const GROUND_SIZE = 40
/** The shadow catcher sits just above the photographed ground, so the two do not flicker. */
const GROUND_LIFT = 0.002
/** The sun's shadow, about as dark as the shadows photographed on an open street or lawn. */
const SHADOW_OPACITY = 0.38
/** Under a soft sky with no direct light, the person still leaves a faint shadow under them. */
const SOFT_SHADOW_OPACITY = 0.22
/** A room is lit by its windows and lamps, which leave only a faint, soft shadow. */
const ROOM_SHADOW_OPACITY = 0.2
/** Half the width of the shadow box around the person, in metres. */
const SHADOW_SPAN = 3
const SUN_DISTANCE = 8
const CHEST_HEIGHT = 1.2
const HARD_SHADOW_RADIUS = 9
const SOFT_SHADOW_RADIUS = 10
const ROOM_SHADOW_RADIUS = 18
/** A photo with no sun is lit from above, so the person still casts a soft shadow under them. */
const OVERHEAD = new Vector3(0.15, 1, 0.1).normalize()
/** The fill comes from the camera's side, a little above the lens, as a phone light or a reflector does. */
const FILL_RISE = 0.35
const FILL_COLOR = '#fff4ea'
/** The rim comes from behind the person, a little above their head. */
const RIM_RISE = 0.45

type LoadedPhoto = {
  /** The cache key: the picture's address, which names the place and its resolution. */
  url: string
  place: CoachPlace
  /** The HDR the people are lit by; its pixels also find the photo's brightest region. */
  light: DataTexture
  /** The tone-mapped photo drawn as the place. */
  picture: Texture
  environment: WebGLRenderTarget
  /** The photo as the ground and sky; null for a photo shown only behind the person. */
  sky: GroundedSkybox | null
  /** Equirect angle of the photo's sun, from its record or its brightest region. */
  sunAngle: number
  /** Equirect angle of the photo's brightest region: its sun, lamp or window. */
  brightestAngle: number
}

/**
 * Where the scene is seen from and when: the lens the fill comes from, the direction the
 * recording camera looks along, which the photo's clearest view faces, and the time that
 * sets the photo's mood.
 */
export type PlaceView = {
  lens: Vector3
  look: Vector3
  timeOfDay: TimeOfDay
  /** The director's view, which faces the photo's director column rather than its clearest view. */
  director: boolean
  /**
   * Where the photo is projected from: the viewer, so the photo reads exactly as taken with
   * nothing near its capture point stretched over the ground. Absent keeps it at the person,
   * for a walking camera, so the ground does not slide under them.
   */
  center?: Vector3
}

/**
 * A photographed place behind the coach's presenter: the 360 photo as the sky and
 * ground, its light as the environment, and a shadow catcher on the photographed
 * ground. Photos load once and stay cached while they are shown.
 */
export class PlaceBackdrop {
  readonly root = new Group()
  /** The environment texture of the shown photo, for the scene's light. */
  environment: Texture | null = null
  /** Turn of the photo that brings its sun to where the coach placed it. */
  turn = 0
  private readonly generator: PMREMGenerator
  private readonly sun = new DirectionalLight('#ffffff', 0)
  /** The photo's own tint, read into one colour each frame. */
  private readonly tint = new Color()
  private readonly fill = new DirectionalLight(FILL_COLOR, 0)
  private readonly rim = new DirectionalLight('#ffffff', 0)
  private readonly shadowMaterial = new ShadowMaterial({ opacity: SHADOW_OPACITY })
  private readonly ground = new Mesh(new PlaneGeometry(GROUND_SIZE, GROUND_SIZE), this.shadowMaterial)
  private readonly loader = new HDRLoader()
  private readonly pictures = new TextureLoader()
  /** Sharpens the photographed ground, which the views see at a grazing angle. */
  private readonly anisotropy: number
  /** Photos by file address, least recently shown first. */
  private readonly photos = new Map<string, LoadedPhoto>()
  /** Photos still downloading, by file address, so overlapping requests share one download. */
  private readonly downloads = new Map<string, Promise<LoadedPhoto>>()
  private requested: string | undefined
  private shown: LoadedPhoto | undefined
  /** The mood of the shown photo at the scene's time, set by arrange. */
  private mood: PlaceMood | undefined

  constructor(renderer: WebGLRenderer) {
    this.generator = new PMREMGenerator(renderer)
    this.anisotropy = renderer.capabilities.getMaxAnisotropy()
    this.ground.rotation.x = -Math.PI / 2
    this.ground.receiveShadow = true
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    this.sun.shadow.camera.left = -SHADOW_SPAN
    this.sun.shadow.camera.right = SHADOW_SPAN
    this.sun.shadow.camera.top = SHADOW_SPAN
    this.sun.shadow.camera.bottom = -SHADOW_SPAN
    this.sun.shadow.camera.near = 0.5
    this.sun.shadow.camera.far = 25
    this.sun.shadow.camera.updateProjectionMatrix()
    this.sun.shadow.radius = HARD_SHADOW_RADIUS
    this.sun.shadow.blurSamples = 16
    this.sun.shadow.bias = -0.0005
    this.sun.shadow.normalBias = 0.02
    this.root.add(this.ground, this.sun, this.sun.target, this.fill, this.fill.target, this.rim, this.rim.target)
    this.root.visible = false
  }

  /** The place whose photo is shown, when it is the place asked for. */
  holds(placeId: string): boolean {
    return this.shown?.place.id === placeId
  }

  /** The photo's exposure at the scene's time, which the renderer applies to the whole frame. */
  exposure(): number {
    if (!this.shown) return 1
    return placeExposure(this.shown.place).exposure * (this.mood?.exposureScale ?? 1)
  }

  /** Strength of the photo's soft light on the people, so they are as bright as the place. */
  environmentIntensity(): number {
    if (!this.shown) return 1
    return placeExposure(this.shown.place).environment * (this.mood?.environmentScale ?? 1)
  }

  /** How far from the person the director's view may stand and still be inside the photo's walls. */
  reach(): number {
    return this.shown ? directorReach(this.shown.place) : Number.POSITIVE_INFINITY
  }

  /** How far from the person the crowd may stand on the shown photo's open ground; unlimited when it does not say. */
  crowdReach(): number {
    return this.shown?.place.crowd_reach_m ?? Number.POSITIVE_INFINITY
  }

  /** Whether the shown photo is a room, whose furniture the crowd cannot see. */
  isInterior(): boolean {
    return this.shown?.place.sky_radius_m !== undefined
  }

  show(visible: boolean) {
    this.root.visible = visible
  }

  /** Shadows follow the render quality: reduced quality draws the photo without them. */
  setShadows(enabled: boolean) {
    this.sun.castShadow = enabled
  }

  /**
   * Loads a place's photo, caches it and shows it once it is ready. Resolves to true when
   * the photo is shown; a request that a newer one has overtaken resolves to false.
   */
  async load(place: CoachPlace, compact: boolean): Promise<boolean> {
    this.requested = place.id
    const photo = await this.photo(place, compact)
    if (this.requested !== place.id) return false
    this.use(photo)
    return true
  }

  /**
   * Places the photo around the person and turns it so its clearest view stands behind
   * them and its sun sits as near as it can to where the coach lit the scene from. The
   * sun light and the shadow catcher follow the photo's sun. A photo without a daylight
   * sun is lit by its own lamp or window when it records one, with a soft shadow;
   * otherwise from above, with no direct light. A room's shadow stays faint and soft.
   * The scene's time sets the photo's mood, and a weak photo gets a soft fill from the
   * camera's side.
   */
  arrange(lighting: EnvironmentLighting, origin: Vector3, view: PlaceView) {
    const photo = this.shown
    if (!photo) return
    const { place } = photo
    const mood = placeMood(place, view.timeOfDay)
    this.mood = mood
    this.environment = photo.environment.texture
    if (!photo.sky) {
      this.arrangeBehind(photo, origin, view)
      return
    }
    this.ground.visible = true
    const sunlit = mood.sunlit && photoHasSun(place) && lighting.sunVisible && lighting.sunIntensity > 0
    const key = place.key_light
    const keyAngle = keyLightAngle(place, photo.brightestAngle)
    const sunTurn = sunlit ? photoTurn(photo.sunAngle, Math.atan2(lighting.sunDirection.z, lighting.sunDirection.x)) : null
    this.turn = placeTurn(place, sunTurn, Math.atan2(view.look.z, view.look.x), view.director)
    const capture = captureOffset(place, this.turn)
    const center = view.center ?? origin
    photo.sky.position.set(center.x + capture.x, place.ground_height_m, center.z + capture.z)
    photo.sky.rotation.y = this.turn
    ;(photo.sky.material as MeshBasicMaterial).color
      .set(mood.tint)
      .multiply(this.tint.set(pictureTint(place)))
      .multiplyScalar(pictureGain(place))
    this.ground.position.set(origin.x, GROUND_LIFT, origin.z)
    this.sun.target.position.set(origin.x, CHEST_HEIGHT, origin.z)
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.keyDirection(photo, lighting, sunlit, mood), SUN_DISTANCE)
    if (sunlit) {
      const color = mood.keyColor ?? key?.color
      this.sun.color.copy(color ? new Color(color) : lighting.sunColor)
      this.sun.intensity = key?.intensity ?? lighting.sunIntensity
    } else if (key && keyAngle !== null) {
      this.sun.color.set(mood.keyColor ?? key.color)
      this.sun.intensity = key.intensity * mood.keyScale
    } else {
      this.sun.intensity = 0
    }
    // A weak lamp leaves a faint shadow; the catcher draws the shadow whatever the light's strength.
    const room = this.isInterior()
    const opacity = sunlit
      ? SHADOW_OPACITY
      : this.sun.intensity > 0
        ? SHADOW_OPACITY * Math.min(1, this.sun.intensity)
        : SOFT_SHADOW_OPACITY
    this.shadowMaterial.opacity = room ? Math.min(opacity, ROOM_SHADOW_OPACITY) : opacity
    this.sun.shadow.radius = room ? ROOM_SHADOW_RADIUS : sunlit ? HARD_SHADOW_RADIUS : SOFT_SHADOW_RADIUS
    this.placeFill(origin, view.lens, (place.fill_intensity ?? 0) + mood.extraFill)
    this.placeRim(origin, view.lens, mood)
  }

  /**
   * A photo shown only behind the person: its clearest view faces the lens from behind
   * them, its soft light and the fill light them, and the drawn set casts its own shadows.
   */
  private arrangeBehind(photo: LoadedPhoto, origin: Vector3, view: PlaceView) {
    this.turn = placeTurn(photo.place, null, Math.atan2(view.look.z, view.look.x))
    this.ground.visible = false
    this.sun.intensity = 0
    this.rim.intensity = 0
    this.placeFill(origin, view.lens, photo.place.fill_intensity ?? 0)
  }

  /** The photo drawn behind everything, for a photo shown only behind the person; null otherwise. */
  background(): Texture | null {
    return this.shown && !this.shown.sky ? this.shown.picture : null
  }

  /** The fill shines from the lens towards the person's chest, slightly from above. */
  private placeFill(origin: Vector3, lens: Vector3, intensity: number) {
    this.fill.intensity = intensity
    this.fill.target.position.set(origin.x, CHEST_HEIGHT, origin.z)
    const from = lens.clone().sub(this.fill.target.position).setY(0)
    if (from.lengthSq() < 1e-6) from.set(0, 0, 1)
    from.normalize().setY(FILL_RISE).normalize()
    this.fill.position.copy(this.fill.target.position).addScaledVector(from, SUN_DISTANCE)
  }

  /** The rim shines from behind the person, opposite the lens and a little above their head. */
  private placeRim(origin: Vector3, lens: Vector3, mood: PlaceMood) {
    this.rim.intensity = mood.rim?.intensity ?? 0
    if (!mood.rim) return
    this.rim.color.set(mood.rim.color)
    this.rim.target.position.set(origin.x, CHEST_HEIGHT, origin.z)
    const away = this.rim.target.position.clone().sub(lens).setY(0)
    if (away.lengthSq() < 1e-6) away.set(0, 0, -1)
    away.normalize().setY(RIM_RISE).normalize()
    this.rim.position.copy(this.rim.target.position).addScaledVector(away, SUN_DISTANCE)
  }

  /** Where the direct light comes from: the photo's sun as turned, its lamp or window, or overhead. */
  private keyDirection(photo: LoadedPhoto, lighting: EnvironmentLighting, sunlit: boolean, mood: PlaceMood): Vector3 {
    if (sunlit) {
      const elevation =
        mood.sunElevationDeg !== null
          ? (mood.sunElevationDeg * Math.PI) / 180
          : (recordedSunElevation(photo.place) ?? Math.asin(Math.min(1, Math.max(-1, lighting.sunDirection.y))))
      return toVector(sunDirection(photo.sunAngle - this.turn, shadowElevation(elevation)))
    }
    const key = photo.place.key_light
    const angle = keyLightAngle(photo.place, photo.brightestAngle)
    if (!key || angle === null) return OVERHEAD
    return toVector(sunDirection(angle - this.turn, shadowElevation((key.elevation_deg * Math.PI) / 180)))
  }

  private photo(place: CoachPlace, compact: boolean): Promise<LoadedPhoto> {
    const { light, picture: url } = placeFiles(place, compact)
    const cached = this.photos.get(url)
    if (cached) {
      // Shown again, so it is the most recent: the cache frees the other photos first.
      this.photos.delete(url)
      this.photos.set(url, cached)
      return Promise.resolve(cached)
    }
    return this.downloads.get(url) ?? this.download(url, light, place)
  }

  private download(url: string, lightUrl: string, place: CoachPlace): Promise<LoadedPhoto> {
    const pending = Promise.all([this.readHdr(lightUrl), this.readPicture(url)])
      .then(([light, picture]) => {
        const photo = this.prepare(url, place, light, picture)
        this.store(photo)
        return photo
      })
      .finally(() => this.downloads.delete(url))
    this.downloads.set(url, pending)
    return pending
  }

  private prepare(url: string, place: CoachPlace, light: DataTexture, picture: Texture): LoadedPhoto {
    light.mapping = EquirectangularReflectionMapping
    picture.mapping = EquirectangularReflectionMapping
    picture.colorSpace = SRGBColorSpace
    picture.anisotropy = this.anisotropy
    const { radius, groundHeight } = placeProjection(place)
    const brightestAngle = estimatedSunAngle(light)
    return {
      url,
      place,
      light,
      picture,
      environment: this.generator.fromEquirectangular(light),
      sky: place.backdrop === 'behind' ? null : photographedSky(picture, groundHeight, radius),
      sunAngle: recordedSunAngle(place) ?? brightestAngle,
      brightestAngle
    }
  }

  private readHdr(url: string): Promise<DataTexture> {
    return new Promise((resolve, reject) => {
      this.loader.load(url, resolve, undefined, () => reject(new Error(`The photo ${url} did not load.`)))
    })
  }

  private readPicture(url: string): Promise<Texture> {
    return new Promise((resolve, reject) => {
      this.pictures.load(url, resolve, undefined, () => reject(new Error(`The photo ${url} did not load.`)))
    })
  }

  /** Caches a new photo, freeing the least recently shown ones beyond the limit. The shown photo stays. */
  private store(photo: LoadedPhoto) {
    this.photos.set(photo.url, photo)
    for (const [url, entry] of this.photos) {
      if (this.photos.size <= CACHED_PHOTOS) break
      if (entry === this.shown) continue
      this.photos.delete(url)
      this.free(entry)
    }
  }

  private use(photo: LoadedPhoto) {
    if (this.shown === photo) return
    if (this.shown?.sky) this.root.remove(this.shown.sky)
    this.shown = photo
    if (photo.sky) this.root.add(photo.sky)
  }

  private free(photo: LoadedPhoto) {
    photo.light.dispose()
    photo.picture.dispose()
    photo.environment.dispose()
    if (photo.sky) {
      photo.sky.geometry.dispose()
      ;(photo.sky.material as MeshBasicMaterial).dispose()
    }
  }
}

/**
 * The photo as ground and sky. It is already tone mapped, so it is drawn as photographed:
 * the frame's exposure lights the people only.
 */
function photographedSky(picture: Texture, groundHeight: number, radius: number): GroundedSkybox {
  const sky = new GroundedSkybox(picture, groundHeight, radius)
  ;(sky.material as MeshBasicMaterial).toneMapped = false
  return sky
}

function toVector({ x, y, z }: { x: number; y: number; z: number }): Vector3 {
  return new Vector3(x, y, z)
}

/** The brightest region of a photo without a recorded sun, as an equirect angle. */
function estimatedSunAngle(texture: DataTexture): number {
  const { data, width, height } = texture.image as { data: Uint16Array; width: number; height: number }
  return columnAngle(brightestColumnShare(data, width, height))
}

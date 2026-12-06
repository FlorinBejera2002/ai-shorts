import type { CameraVisualization, CameraViewMode } from '@/lib/camera-visualization'
import type { FrameQuality } from '@/lib/frame-budget'
import type { CoachEnvironment, CoachPeople } from '@/lib/coach-environment'
import { type CoachPlace, SEATED_HIP_HEIGHT_M, choosePlace, mayHavePhoto, seatedViewDistance, seatedViewHeight } from '@/lib/coach-place'
import { stepLiftAt } from '@/lib/crowd-motion'
import type { FloorPoint } from '@/lib/crowd-layout'
import type { Presenter } from '@/lib/filming-setup'
import type { Rig } from '@/lib/shoot'
import {
  AgXToneMapping,
  BufferGeometry,
  type Camera,
  Color,
  DoubleSide,
  Group,
  LineDashedMaterial,
  LineSegments,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  NeutralToneMapping,
  OrthographicCamera,
  PMREMGenerator,
  PerspectiveCamera,
  PlaneGeometry,
  RectAreaLight,
  Scene,
  SpotLight,
  type Texture,
  VSMShadowMap,
  Vector3,
  WebGLRenderer
} from 'three'
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js'
import type { SetKind } from './environments/environment-kit'
import { type EnvironmentLighting, environmentLighting } from './environments/environment-lighting'
import { PHOTO_GRAIN_ALPHA, drawNightGrain } from './environments/night-grain'
import { SEAT_CONTACT_DROP_M, SEAT_CONTACT_FORWARD_M, createSeatContact } from './seat-contact'
import { PlaceBackdrop, type PlaceView } from './place-backdrop'
import { loadPlaceCatalog } from './place-catalog'
import { StudioCharacter } from './studio-character'
import { StudioEnvironment } from './studio-environment'
import { OCTABOX, createRig, createSoftbox } from './studio-gear'
import { StudioMeasures } from './studio-measures'
import { BEHIND_METRES, type OperatorMotion, StudioOperator } from './studio-operator'
import {
  type PeopleScene,
  StudioPeople,
  createSecondPresenter,
  crowdSeed,
  placeSecondPresenter,
  setSecondPresenterShadow
} from './studio-people'
import { toStudio } from './studio-space'
import { TABLE, createBackdrop, createTable, disposeProps } from './studio-props'

export type StudioShot = {
  visualization: CameraVisualization
  view: CameraViewMode
  /** Playback position, for the small moves of the person. */
  seconds: number
  /** Distances and heights over the set, outside the camera view. */
  measures: boolean
  /** Language of the measures written on the set. */
  locale: string
  /** The place filmed; absent for the studio. */
  environment?: CoachEnvironment
  /** The scene's rig, which decides what holds the device. Absent keeps the tripod. */
  rig?: Rig
  /** The walked route of a moving camera; absent for a still camera. */
  motion?: OperatorMotion
  /** Reduced quality hides the crowd and turns the shadows off. Absent means full quality. */
  quality?: FrameQuality
}

/** A scene without a shoot plan: one presenter and nobody else. */
const NO_PEOPLE: CoachPeople = { crowd: 'none', presenterCount: 1, featuredCount: 0, walkingSubject: false }

/** Far plane of the studio camera; a set's sky lies further away, so its camera sees further. */
const STUDIO_FAR = 80
const SET_FAR = 400
const BACKDROP_DISTANCE = 1.6
/** Room left around the set for the controls laid over the stage. */
const MARGIN = { x: 1.12, y: 1.32 }
/** A set's view stands further back, so the place around the shot shows as a behind-the-scenes photo would. */
const SET_MARGIN = { x: 1.4, y: 1.5 }
const DIRECTOR = { fov: 34, elevation: 12 }
/** Where a seated view looks, in metres: between the lap and the chest, so the lap on the cushion stays clear of the controls. */
const SEATED_LOOK_HEIGHT_M = 1.22
/** A seated view frames the seat cushion this far below the hips, so the seat shows under the presenter. */
const SEATED_FRAME_BELOW_HIPS_M = 0.4
/** The photos are graded with AgX, which keeps daylight and interiors natural; the studio keeps Neutral. */
const PHOTO_TONE_MAPPING = AgXToneMapping
/** The softbox stands closer than the light it gives, so the set stays compact. */
const SOFTBOX_REACH = 0.68
/**
 * Share of the softbox given by its whole front, for soft wrap and falloff;
 * the rest comes from a spot that casts the shadow.
 */
const AREA_SHARE = 0.6
/** Square with the same surface as the octagonal front: 2√2 r² for its 0.443 m radius. */
const SOFTBOX_FACE = 0.745
/** Sides the studio is seen from, best first. */
const DIRECTOR_AZIMUTHS = [42, 72, -42, -72]
/**
 * A seated photo's capture point lies at the presenter's right, between the front seats, so the
 * presenter faces the car's front with the seat back behind them.
 */
const SEATED_DIRECTOR_AZIMUTH = -72
/** Closer than this, the camera or the softbox would stand in front of the person. */
const DIRECTOR_CLEARANCE = { camera: 30, softbox: 50, setCamera: 55 }
/** Inside a photographed room, the director's view stands no higher than this and widens no further. */
const REACH_VIEW_TOP = 2.1
const REACH_MAX_FOV = 70
const REACH_WIDEST_FOV = 84
const OPERATOR_TOP = 1.85
/** The box the drawn presenter fills, hair and open arms included, in metres either side of their centre and up to the crown. */
const PERSON_REACH = { side: 0.5, top: 1.85 }
/**
 * In a photographed room the director's view sees the photo from this share of the way from
 * the person to the view: the person keeps to the open floor near the capture point, and the
 * walls stay close to how they were photographed.
 */
const ROOM_CENTER_SHARE = 0.5
/** A camera above a table sees hands, not the head of someone leaning over them. */
const OVERHEAD_TOP = 1.15

const fieldOfViewLine = new LineDashedMaterial({
  color: '#ffffff',
  dashSize: 0.06,
  gapSize: 0.045,
  transparent: true,
  opacity: 0.85
})

/** One WebGL studio draws every preview on the page into plain canvases. */
export class StudioRenderer {
  private readonly renderer: WebGLRenderer
  private readonly scene = new Scene()
  private readonly backdrop = createBackdrop()
  private readonly table = createTable()
  private readonly key = new SpotLight('#fff1e2', 38, 14, 0.6, 0.9, 2)
  private readonly rim = new SpotLight('#fff4ea', 13, 10, 0.5, 0.8, 2)
  private readonly area = new RectAreaLight('#fff1e2', 1, SOFTBOX_FACE, SOFTBOX_FACE)
  private readonly characters = new Map<Presenter, StudioCharacter>()
  /** Camera, light and field of view, for the views from outside the shot. */
  private readonly equipment = new Group()
  private equipmentPlacement = ''
  private readonly measures = new StudioMeasures()
  private readonly environment = new StudioEnvironment()
  private readonly operator = new StudioOperator()
  /** The second presenter, a neutral capsule beside the first; shown only for two presenters. */
  private readonly secondPresenter = createSecondPresenter()
  /** The soft shadow under a seated presenter's hips, shown only in a seated photo. */
  private readonly seatContact = createSeatContact()
  /** The crowd and featured people of the set on screen, rebuilt when the set changes. */
  private people: StudioPeople | undefined
  /** The view being drawn shows a set rather than the studio. */
  private inSet = false
  private readonly roomLight: Texture
  /** The photographed places that load for the sets on screen, and the one of the shown view. */
  private readonly placePhotos: PlaceBackdrop
  private catalog: readonly CoachPlace[] = []
  /** The photographed place of each scene, looked up once the catalogue is loaded. */
  private readonly places = new WeakMap<CoachEnvironment, CoachPlace | null>()
  private photo: CoachPlace | undefined
  /** The colour behind every view without a photo drawn behind it. */
  private readonly sky = new Color('#a9a6a0')

  constructor(onContextLost: () => void) {
    RectAreaLightUniformsLib.init()
    this.renderer = new WebGLRenderer({ antialias: true })
    // A seated presenter hides the body below the seat with a clipping plane.
    this.renderer.localClippingEnabled = true
    this.renderer.domElement.addEventListener('webglcontextlost', onContextLost, { once: true })
    this.renderer.toneMapping = NeutralToneMapping
    this.placePhotos = new PlaceBackdrop(this.renderer)
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = VSMShadowMap
    this.scene.background = this.sky
    this.roomLight = this.createRoomLight()
    this.scene.environment = this.roomLight
    this.key.castShadow = true
    this.key.shadow.mapSize.set(1024, 1024)
    this.key.shadow.radius = 6
    this.key.shadow.blurSamples = 16
    this.key.shadow.bias = -0.0004
    this.key.shadow.normalBias = 0.012
    this.key.shadow.camera.near = 0.5
    this.key.shadow.camera.far = 9
    this.scene.add(this.key, this.key.target, this.area, this.rim, this.rim.target)
    this.scene.add(
      this.backdrop,
      this.table,
      this.equipment,
      this.operator.root,
      this.measures.group,
      this.environment.root,
      this.placePhotos.root,
      this.secondPresenter,
      this.seatContact
    )
  }

  /** Puts a place's set on the scene; resolves once it can be drawn. */
  setEnvironment(kind: SetKind): Promise<void> {
    return this.environment.request(kind)
  }

  /**
   * Loads the photographed place that fits the scene, if one does, and resolves to
   * whether its photo is shown. Until then, the scene is drawn with its procedural set.
   * Scenes that cannot have a photo do not load the catalogue.
   */
  async loadPhoto(environment: CoachEnvironment): Promise<boolean> {
    if (!mayHavePhoto(environment)) return false
    this.catalog = await loadPlaceCatalog()
    const place = this.placeOf(environment)
    if (place === null) return false
    return this.placePhotos.load(place, hasLittleMemory())
  }

  /** The photographed place of a scene; null until the catalogue is loaded, so that is not remembered. */
  private placeOf(environment: CoachEnvironment): CoachPlace | null {
    if (this.catalog.length === 0) return null
    let place = this.places.get(environment)
    if (place === undefined) {
      place = choosePlace(this.catalog, environment)
      this.places.set(environment, place)
    }
    return place
  }

  async prepare(presenter: Presenter) {
    if (this.characters.has(presenter)) return
    const character = await StudioCharacter.load(presenter)
    if (this.characters.has(presenter)) return
    character.root.visible = false
    this.characters.set(presenter, character)
    this.scene.add(character.root)
  }

  isReady(presenter: Presenter) {
    return this.characters.has(presenter)
  }

  draw(canvas: HTMLCanvasElement, width: number, height: number, shot: StudioShot) {
    const set = shot.environment?.kind === 'studio' ? undefined : shot.environment
    // The set is loaded before its view is drawn; until then the view keeps its last frame.
    if (set && !this.environment.holds(set.kind)) return
    this.inSet = set !== undefined
    this.photo = set ? this.shownPhoto(set) : undefined
    this.showPhoto(this.photo)
    this.environment.show(this.inSet)
    const camera = this.createViewer(shot, width / height)
    this.arrange(shot, camera)
    this.arrangePeople(shot)
    if (this.measures.group.visible) {
      camera.updateMatrixWorld()
      this.measures.fit(camera, {
        width: canvas.clientWidth || width,
        height: canvas.clientHeight || height
      })
    }
    this.renderer.setSize(width, height, false)
    this.renderer.render(this.scene, camera)
    if (canvas.width !== width) canvas.width = width
    if (canvas.height !== height) canvas.height = height
    const context = canvas.getContext('2d')
    context?.drawImage(this.renderer.domElement, 0, 0)
    if (context && shot.view === 'camera' && set?.kind === 'night_street') {
      drawNightGrain(context, width, height, this.photo ? PHOTO_GRAIN_ALPHA : undefined)
    }
  }

  private arrange(shot: StudioShot, viewer: Camera) {
    const { visualization, view, seconds, measures, locale, environment, motion, rig } = shot
    const { scene } = visualization
    const plan = environment?.people ?? NO_PEOPLE
    const full = shot.quality !== 'reduced'
    this.applyQuality(full)
    const person = toStudio(scene.subjectPosition)
    person.z -= scene.subjectAdvance
    for (const [presenter, { root }] of this.characters) root.visible = presenter === scene.presenter
    const character = this.characters.get(scene.presenter)
    // A walking subject lifts a little with each step; a playhead that stands still keeps it on the floor.
    const seated = this.photo?.seat_height_m !== undefined
    character?.seatOn(seated)
    character?.place(person, stepLiftAt(seconds, plan.walkingSubject))
    this.seatContact.visible = seated
    this.seatContact.position.set(person.x, SEATED_HIP_HEIGHT_M - SEAT_CONTACT_DROP_M, person.z + SEAT_CONTACT_FORWARD_M)
    character?.pose(scene.pose, seconds)
    this.table.position.copy(person)
    this.table.visible = scene.pose === 'table'

    const chest = toStudio(scene.subjectPosition).setY(1.2)
    const studio = !this.inSet
    this.backdrop.visible = studio
    this.key.visible = studio
    this.area.visible = studio
    this.rim.visible = studio
    this.scene.environment = studio ? this.roomLight : null
    // Only a photo turns the light; the studio and the procedural sets keep the room's orientation.
    this.scene.environmentRotation.y = 0
    if (studio) {
      this.lightStudio(visualization, chest)
    } else if (environment) {
      const lighting = environmentLighting(environment, toStudio(visualization.camera.forward))
      if (this.photo) {
        this.arrangePhoto(lighting, person, this.placeView(shot, viewer, environment))
      }
      else this.environment.update({ ...lighting, castsShadows: lighting.castsShadows && full })
    }

    this.equipment.visible = view !== 'camera'
    this.measures.group.visible = this.equipment.visible && measures
    if (this.equipment.visible) this.placeEquipment(visualization, chest, locale, rig)
    this.operator.root.visible = motion !== undefined && this.equipment.visible
    if (motion) {
      this.operator.setRoute(motion.path)
      this.operator.setLabel(motion.label)
      this.operator.place(visualization.camera, seconds, motion.walking)
    }
  }

  /**
   * How the photo is seen in this view. A still camera and the director's view see it from
   * where they stand, so it reads exactly as taken; the director's view faces the photo's own
   * director column. A walking camera and the plan keep it at the person.
   */
  private placeView({ visualization, view, motion }: StudioShot, viewer: Camera, environment: CoachEnvironment): PlaceView {
    const lens = toStudio(visualization.camera.position)
    const director = view === 'director'
    const person = toStudio(visualization.scene.subjectPosition).setY(0)
    person.z -= visualization.scene.subjectAdvance
    // A room's open floor lies near its capture point: the director's view sees it from part of the way to the person.
    const share = this.placePhotos.isInterior() ? ROOM_CENTER_SHARE : 1
    const center = director
      ? person.clone().lerp(viewer.position.clone().setY(0), share)
      : view === 'camera' && !motion
        ? lens
        : undefined
    return {
      lens,
      look: director ? viewer.getWorldDirection(new Vector3()) : toStudio(visualization.camera.forward),
      timeOfDay: environment.timeOfDay,
      director,
      center
    }
  }

  /** Reduced quality turns the shadows off: the renderer's map, the studio key light, the photo's sun and the second presenter. */
  private applyQuality(full: boolean) {
    this.renderer.shadowMap.enabled = full
    this.key.castShadow = full
    this.placePhotos.setShadows(full)
    setSecondPresenterShadow(this.secondPresenter, full)
  }

  /**
   * The photographed place shown for a set in this view, once its photo is loaded and fits the scene.
   */
  private shownPhoto(set: CoachEnvironment): CoachPlace | undefined {
    const place = this.placeOf(set)
    return place && this.placePhotos.holds(place.id) ? place : undefined
  }

  /** A photo replaces the drawn set, which stays hidden while the photo shows. */
  private showPhoto(photo: CoachPlace | undefined) {
    const visible = photo !== undefined
    this.placePhotos.show(visible)
    this.environment.showKit(!visible)
    this.scene.background = this.sky
    this.scene.backgroundRotation.y = 0
    this.renderer.toneMapping = visible ? PHOTO_TONE_MAPPING : NeutralToneMapping
    // A photo's exposure follows its mood, which arrangePhoto sets for the scene's time.
    this.renderer.toneMappingExposure = 1
  }

  /** The photo lights the person from its sky and casts the sun's shadow onto its ground. */
  private arrangePhoto(lighting: EnvironmentLighting, origin: Vector3, view: PlaceView) {
    this.placePhotos.arrange(lighting, origin, view)
    this.renderer.toneMappingExposure = this.placePhotos.exposure()
    this.scene.environment = this.placePhotos.environment
    this.scene.environmentRotation.y = this.placePhotos.turn
    // The photo's own sky lights the person, as strongly as the photo is bright.
    this.scene.environmentIntensity = this.placePhotos.environmentIntensity()
  }

  /**
   * The people of the frame. A second presenter stands beside the first in every view.
   * A set also gets its crowd and featured people, placed in the set's own frame once
   * its view has turned the set towards the viewer.
   */
  private arrangePeople(shot: StudioShot) {
    const { scene, camera } = shot.visualization
    const plan = shot.environment?.people ?? NO_PEOPLE
    const person = toStudio(scene.subjectPosition)
    person.z -= scene.subjectAdvance
    this.secondPresenter.visible = plan.presenterCount === 2
    placeSecondPresenter(this.secondPresenter, person, toStudio(camera.right))
    const kind = shot.environment?.kind
    if (!this.inSet || !kind || kind === 'studio') return
    const root = this.environment.root
    root.updateMatrixWorld(true)
    const people = this.peopleOf(kind)
    people.setQuality(shot.quality !== 'reduced')
    // A photographed room's furniture is only a picture, so no crowd stands in it.
    const crowd = this.photo && this.placePhotos.isInterior() ? 'none' : plan.crowd
    people.arrange(this.peopleScene(shot, kind, { ...plan, crowd }))
  }

  /** The people of a set are built for the set on screen and freed when another set replaces it. */
  private peopleOf(kind: SetKind): StudioPeople {
    if (this.people?.kind !== kind) {
      this.people?.dispose()
      this.people = new StudioPeople(kind)
      this.environment.root.add(this.people.root)
    }
    return this.people
  }

  /** The camera, the route and the crowd's seed, measured in the set's frame. */
  private peopleScene(shot: StudioShot, kind: SetKind, plan: CoachPeople): PeopleScene {
    const { scene, camera, horizontalFov } = shot.visualization
    const root = this.environment.root
    const floorOf = (point: Vector3): FloorPoint => ({ x: point.x, z: point.z })
    return {
      seed: crowdSeed(kind, scene.subjectPosition),
      crowd: plan.crowd,
      featuredCount: plan.featuredCount,
      camera: floorOf(root.worldToLocal(toStudio(camera.position))),
      frameSlope: Math.tan(MathUtils.degToRad(horizontalFov) / 2),
      path: (shot.motion?.path.ticks ?? []).map((tick) =>
        floorOf(root.worldToLocal(toStudio({ x: tick.x, y: 0, z: tick.z })))
      ),
      reach: this.photo ? this.placePhotos.crowdReach() : undefined
    }
  }

  /** The studio's own light: a softbox in front of the person, with an edge light behind. */
  private lightStudio(visualization: CameraVisualization, chest: Vector3) {
    const { light } = visualization
    // The light leaves the diffuser; closer, it needs less power for the same exposure.
    const softbox = softboxPosition(visualization)
    const power = light.key * SOFTBOX_REACH ** 2
    this.key.position.copy(softbox)
    this.key.target.position.copy(chest)
    this.key.intensity = power * (1 - AREA_SHARE)
    // Same light on the person from the whole front: power over the face's surface.
    this.area.position.copy(softbox)
    this.area.lookAt(chest)
    this.area.intensity = (power * AREA_SHARE) / SOFTBOX_FACE ** 2
    // The edge light stands opposite the main one, behind the person.
    this.rim.position.set(chest.x - Math.sign(light.position.x - chest.x) * 1.9, 2.7, chest.z - 1.4)
    this.rim.target.position.copy(chest).setY(1.4)
    this.rim.intensity = light.rim
    this.scene.environmentIntensity = light.fill
  }

  /** Rebuilds the equipment only when it moves; most of a playback stands still. */
  private placeEquipment(visualization: CameraVisualization, chest: Vector3, locale: string, rig: Rig | undefined) {
    const { scene, camera, light, horizontalFov, verticalFov } = visualization
    const placement = JSON.stringify([
      this.inSet,
      scene.device,
      scene.frameAspect,
      camera,
      light.position,
      horizontalFov,
      verticalFov,
      scene.pose,
      scene.subjectPosition,
      scene.subjectAdvance,
      locale,
      rig,
      this.photo?.seat_height_m !== undefined
    ])
    if (placement === this.equipmentPlacement) return
    this.equipmentPlacement = placement
    disposeProps(this.equipment)
    this.equipment.clear()
    // A set has no softbox: its light comes from the sun, the windows or the lamps.
    const softbox = !this.inSet ? [createSoftbox(softboxPosition(visualization), chest)] : []
    const subject = toStudio(scene.subjectPosition)
    subject.z -= scene.subjectAdvance
    this.equipment.add(
      createRig(scene, {
        position: toStudio(camera.position),
        forward: toStudio(camera.forward),
        subject,
        rig
      }),
      ...softbox,
      // A seated photo draws no field-of-view guides: they would lie over the real interior.
      ...(this.photo?.seat_height_m === undefined ? [createFieldOfView(visualization)] : [])
    )
    this.placeMeasures(visualization, chest, locale)
  }

  /** How far the light and the camera stand from the person, and how high. */
  private placeMeasures({ scene, camera }: CameraVisualization, chest: Vector3, locale: string) {
    const studio = !this.inSet
    const softbox = this.key.position
    const lens = toStudio(camera.position)
    const aim = toStudio(camera.aimPoint)
    // At a table the camera films the product; otherwise it films the person where they stand.
    const person = toStudio(scene.subjectPosition).setY(aim.y)
    person.z -= scene.subjectAdvance
    const subject = scene.pose === 'table' ? aim : person
    const overhead = camera.forward.y < -0.7
    this.measures.reset(locale)
    if (studio) this.measures.distance(softbox, chest)
    this.measures.distance(lens, subject)
    // Heights sit below the light and the camera, away from the controls over
    // the top of the stage and from the distance next to them.
    if (studio) this.measures.height(softbox, -(OCTABOX.radius + 0.14))
    this.measures.height(lens, overhead ? 0.16 : -0.2)
  }

  private createViewer({ visualization, view, motion }: StudioShot, aspect: number): Camera {
    const { scene, camera, verticalFov } = visualization
    const person = toStudio(scene.subjectPosition)
    const lens = toStudio(camera.position)
    const far = this.inSet ? SET_FAR : STUDIO_FAR
    if (view === 'camera') {
      const near = camera.forward.y < -0.7 ? Math.max(0.05, lens.y - OVERHEAD_TOP) : 0.05
      const viewer = new PerspectiveCamera(verticalFov, aspect, near, far)
      viewer.position.copy(lens)
      viewer.up.copy(toStudio(camera.up))
      viewer.lookAt(lens.clone().add(toStudio(camera.forward)))
      this.placeBackdrop(person, lens, BACKDROP_DISTANCE + scene.subjectAdvance, scene.subjectAdvance, lens)
      return viewer
    }

    const softbox = softboxPosition(visualization)
    // The camera, the person and the table, and in the studio the softbox. The person's box
    // holds their hair and their gestures from whichever side the view stands on.
    const points = [lens, lens.clone().setY(0)]
    for (const x of [-PERSON_REACH.side, PERSON_REACH.side]) {
      for (const z of [-PERSON_REACH.side, PERSON_REACH.side]) {
        for (const y of [0, PERSON_REACH.top]) {
          points.push(new Vector3(person.x + x, y, person.z - scene.subjectAdvance + z))
        }
      }
    }
    if (scene.pose === 'table') {
      const edge = TABLE.z + TABLE.depth / 2
      for (const x of [-TABLE.width / 2, TABLE.width / 2]) {
        points.push(new Vector3(person.x + x, TABLE.top, person.z + edge))
      }
    }
    // A set's vehicle stays whole in the director's view, whichever way it faces.
    points.push(...this.environment.framePoints(person))
    // Close to a person in a photographed room or on a small roof, the shot is kept whole; whoever holds the camera may leave its edge.
    const closePoints = [...points, lens.clone().setY(OPERATOR_TOP)]
    // Whoever holds a moving camera stands just behind the lens, as tall as a person; the view keeps them whole.
    if (motion) {
      const behind = toStudio(camera.forward).setY(0)
      if (behind.lengthSq() > 0) behind.normalize()
      const operator = lens.clone().addScaledVector(behind, -BEHIND_METRES)
      points.push(operator.clone().setY(0), operator.clone().setY(OPERATOR_TOP))
    }
    // A set draws no softbox, so its view frames the camera and the person alone.
    if (!this.inSet) {
      points.push(softbox.clone().setY(0))
      for (const x of [-0.5, 0.5]) {
        for (const z of [-0.5, 0.5]) {
          points.push(softbox.clone().add(new Vector3(x, 0.4, z)))
        }
      }
    }
    if (view === 'top') {
      this.placeBackdrop(person, person.clone().setZ(person.z + 1), 40, scene.subjectAdvance, lens)
      return fitPlan(points, aspect)
    }
    const azimuth = directorAzimuth(azimuthFrom(person, lens), this.inSet ? null : azimuthFrom(person, softbox))
    const photo = this.photo
    const seatDistance = photo ? seatedViewDistance(photo) : null
    let viewer: PerspectiveCamera
    if (photo && seatDistance !== null) {
      // A seated photo is seen from its capture point, so the seat it shows lies where the person sits.
      const seat = person.clone().setY(0).setZ(person.z - scene.subjectAdvance)
      viewer = seatedDirector(seat, SEATED_DIRECTOR_AZIMUTH, seatDistance, seatedViewHeight(photo), points, aspect, far)
    } else {
      viewer = fitDirector(points, aspect, azimuth, far, this.inSet ? SET_MARGIN : MARGIN)
      // In a photographed room or on a small roof, the view stays within reach of the person.
      if (photo) keepWithinReach(viewer, closePoints, person.clone().setZ(person.z - scene.subjectAdvance), this.placePhotos.reach(), aspect)
    }
    const behind = Math.max(
      ...points.map((point) => point.clone().sub(person).setY(0).length())
    )
    this.placeBackdrop(
      person,
      viewer.position,
      Math.max(BACKDROP_DISTANCE, behind + 0.6),
      scene.subjectAdvance,
      lens
    )
    return viewer
  }

  /**
   * The paper always hangs behind the person, as seen by the viewer. A set stands
   * around the point the person stands on, which is `subjectAdvance` short of the
   * subject position while they walk in.
   */
  private placeBackdrop(person: Vector3, viewer: Vector3, distance: number, subjectAdvance: number, lens: Vector3) {
    if (this.inSet) {
      this.environment.place(person.clone().setZ(person.z - subjectAdvance), viewer, lens)
      return
    }
    const angle = Math.atan2(viewer.x - person.x, viewer.z - person.z)
    this.backdrop.rotation.y = angle
    this.backdrop.position.set(
      person.x - Math.sin(angle) * distance,
      0,
      person.z - Math.cos(angle) * distance
    )
  }

  /** Soft panels around the set, as in a photo studio. */
  private createRoomLight() {
    const room = new Scene()
    room.background = new Color(0.16, 0.17, 0.19)
    const panel = (
      size: [number, number],
      position: [number, number, number],
      strength: number,
      color: string
    ) => {
      const material = new MeshBasicMaterial({
        color: new Color(color).multiplyScalar(strength),
        side: DoubleSide
      })
      const mesh = new Mesh(new PlaneGeometry(...size), material)
      mesh.position.set(...position)
      mesh.lookAt(0, 1.3, 0)
      room.add(mesh)
    }
    panel([2.4, 2.4], [-2.6, 2.4, 2.4], 9, '#fff3e6')
    panel([2, 3], [3.4, 1.8, 1.6], 2.2, '#e6efff')
    panel([1.2, 3], [2, 2.3, -3], 5, '#ffffff')
    panel([5, 5], [0, 5, 0], 1.2, '#ffffff')
    const generator = new PMREMGenerator(this.renderer)
    const { texture } = generator.fromScene(room, 0.03)
    generator.dispose()
    disposeProps(room)
    return texture
  }
}

/**
 * Devices that report little memory draw photos at the lighter resolution. Phones see
 * much of the photographed ground in their tall view, which the 1k photo smears, so a
 * phone with memory to spare takes the sharp photo too.
 */
const LOW_MEMORY_GB = 4
function hasLittleMemory() {
  const { deviceMemory } = navigator as Navigator & { deviceMemory?: number }
  return deviceMemory !== undefined && deviceMemory < LOW_MEMORY_GB
}

function softboxPosition({ scene, light }: CameraVisualization) {
  const chest = toStudio(scene.subjectPosition).setY(1.2)
  return chest.lerp(toStudio(light.position), SOFTBOX_REACH)
}

function fitPlan(points: Vector3[], aspect: number) {
  const xs = points.map((point) => point.x)
  const zs = points.map((point) => point.z)
  const border = 0.4
  const width = (Math.max(...xs) - Math.min(...xs) + border) * MARGIN.x
  const depth = (Math.max(...zs) - Math.min(...zs) + border) * MARGIN.y
  const halfHeight = Math.max(depth, width / aspect) / 2
  const viewer = new OrthographicCamera(
    -halfHeight * aspect,
    halfHeight * aspect,
    halfHeight,
    -halfHeight,
    0.1,
    20
  )
  const centre = new Vector3(
    (Math.max(...xs) + Math.min(...xs)) / 2,
    0,
    (Math.max(...zs) + Math.min(...zs)) / 2
  )
  viewer.position.copy(centre).setY(10)
  // The plan is read from behind the camera, with the person ahead.
  viewer.up.set(0, 0, -1)
  viewer.lookAt(centre)
  return viewer
}

function azimuthFrom(person: Vector3, point: Vector3) {
  return MathUtils.radToDeg(Math.atan2(point.x - person.x, point.z - person.z))
}

/**
 * The side the director's view stands on: clear of the camera and of the softbox. A set
 * has no softbox, so its view keeps further from the camera and whoever holds it instead.
 */
function directorAzimuth(camera: number, softbox: number | null) {
  const apart = (a: number, b: number) =>
    Math.abs(MathUtils.euclideanModulo(a - b + 180, 360) - 180)
  const cameraClearance = softbox === null ? DIRECTOR_CLEARANCE.setCamera : DIRECTOR_CLEARANCE.camera
  return (
    DIRECTOR_AZIMUTHS.find(
      (side) =>
        apart(side, camera) >= cameraClearance && (softbox === null || apart(side, softbox) >= DIRECTOR_CLEARANCE.softbox)
    ) ?? DIRECTOR_AZIMUTHS[0]!
  )
}

function fitDirector(points: Vector3[], aspect: number, azimuth: number, far: number, margin: { x: number; y: number }) {
  const viewer = new PerspectiveCamera(DIRECTOR.fov, aspect, 0.1, far)
  const direction = new Vector3().setFromSphericalCoords(
    1,
    MathUtils.degToRad(90 - DIRECTOR.elevation),
    MathUtils.degToRad(azimuth)
  )
  viewer.position.copy(direction)
  viewer.lookAt(0, 0, 0)
  viewer.updateMatrixWorld()
  const local = points.map((point) => point.clone().applyQuaternion(viewer.quaternion.clone().invert()))
  const middle = (axis: 'x' | 'y') =>
    (Math.max(...local.map((point) => point[axis])) + Math.min(...local.map((point) => point[axis]))) / 2
  const centre = new Vector3(middle('x'), middle('y'), 0)
  const slope = Math.tan(MathUtils.degToRad(DIRECTOR.fov) / 2)
  const distance = Math.max(
    ...local.map(
      (point) =>
        point.z +
        Math.max(
          (Math.abs(point.y - centre.y) * margin.y) / slope,
          (Math.abs(point.x - centre.x) * margin.x) / (slope * aspect)
        )
    )
  )
  viewer.position.copy(centre.setZ(distance).applyQuaternion(viewer.quaternion))
  return viewer
}

/**
 * Brings the director's view within `reach` of the photo's capture point, keeping its side,
 * at most at a standing eye height, and widens its field of view until the set fits again.
 */
function keepWithinReach(viewer: PerspectiveCamera, points: Vector3[], centre: Vector3, reach: number, aspect: number) {
  const offset = viewer.position.clone().sub(centre).setY(0)
  const distance = offset.length()
  if (distance <= reach) return
  viewer.position.set(centre.x, Math.min(viewer.position.y, REACH_VIEW_TOP), centre.z).addScaledVector(offset, reach / distance)
  fitFieldOfView(viewer, points, aspect)
}

/**
 * The director's view of a seated presenter in a seated photo: it stands at the photo's capture
 * point, `distance` metres from the person on the side of `azimuth`, at the photo's camera height.
 * Its field widens or narrows to frame the points.
 */
function seatedDirector(seat: Vector3, azimuth: number, distance: number, height: number, points: Vector3[], aspect: number, far: number) {
  const viewer = new PerspectiveCamera(DIRECTOR.fov, aspect, 0.1, far)
  const side = new Vector3().setFromSphericalCoords(1, Math.PI / 2, MathUtils.degToRad(azimuth))
  viewer.position.copy(seat).addScaledVector(side, distance).setY(height)
  // The seat hides the legs, so the frame keeps to the seat cushion and up: whatever lies lower counts at the cushion.
  const framed = points.map((point) => new Vector3(point.x, Math.max(point.y, SEATED_HIP_HEIGHT_M - SEATED_FRAME_BELOW_HIPS_M), point.z))
  // Looking at the person keeps the seat the photo shows on the line of sight from the capture point.
  fitFieldOfView(viewer, framed, aspect, seat.clone().setY(SEATED_LOOK_HEIGHT_M))
  return viewer
}

/**
 * Points the view at `target`, or at the middle of the points, then narrows or widens its field until
 * the points fit the frame.
 */
function fitFieldOfView(viewer: PerspectiveCamera, points: Vector3[], aspect: number, target?: Vector3) {
  const middle = target ?? points.reduce((sum, point) => sum.add(point), new Vector3()).divideScalar(points.length)
  viewer.lookAt(middle)
  viewer.updateMatrixWorld()
  const inverse = viewer.matrixWorldInverse
  let slope = Math.tan(MathUtils.degToRad(DIRECTOR.fov) / 2)
  for (const point of points) {
    const local = point.clone().applyMatrix4(inverse)
    const depth = -local.z
    if (depth < 0.2) continue
    slope = Math.max(slope, (Math.abs(local.y) * MARGIN.y) / depth, (Math.abs(local.x) * MARGIN.x) / (depth * aspect))
  }
  // A narrow view may widen further upwards, so its sides keep the same field as a wide one.
  const widest = Math.max(REACH_MAX_FOV, MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(REACH_MAX_FOV) / 2) / aspect)))
  viewer.fov = Math.min(MathUtils.radToDeg(2 * Math.atan(slope)), widest, REACH_WIDEST_FOV)
  viewer.updateProjectionMatrix()
}

/** What the recording camera sees, drawn from the lens to the person. */
function createFieldOfView({ camera, horizontalFov, verticalFov }: CameraVisualization) {
  const lens = toStudio(camera.position)
  const aim = toStudio(camera.aimPoint)
  const distance = lens.distanceTo(aim)
  const right = toStudio(camera.right).multiplyScalar(
    Math.tan(MathUtils.degToRad(horizontalFov) / 2) * distance
  )
  const up = toStudio(camera.up).multiplyScalar(
    Math.tan(MathUtils.degToRad(verticalFov) / 2) * distance
  )
  const centre = lens.clone().addScaledVector(toStudio(camera.forward), distance)
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1]
  ].map(([x, y]) => centre.clone().addScaledVector(right, x!).addScaledVector(up, y!))
  const lines = new LineSegments(
    new BufferGeometry().setFromPoints(
      corners.flatMap((corner, index) => [lens, corner, corner, corners[(index + 1) % 4]!])
    ),
    fieldOfViewLine
  )
  lines.computeLineDistances()
  return lines
}

import { type FilmingSetup, type ShotId, activePhoneLens, normalizeFilmingSetup, resolveShot } from './filming-setup'
import { type Daylight, type LightCheck, type ShootDate, lightCheck } from './filming-schedule'
import { type ScriptRecord, type ScriptScene, sceneKey } from './scripts-workspace'
import {
  type Production,
  type Shoot,
  type ShootLocation,
  type TimeOfDay,
  isOutdoorLocation,
  normalizeProduction
} from './shoot'

/*
 * A filming day takes the scenes of one or more scripts and puts those filmed
 * from the same camera position next to each other, so the camera moves less.
 */

export const MAX_FILMING_SCRIPTS = 10

/** A light that needs a sun window: golden hour, blue hour or night. */
export type SunWindowKind = 'golden' | 'blue' | 'night'

const SUN_WINDOW_KINDS: Partial<Record<TimeOfDay, SunWindowKind>> = {
  golden_morning: 'golden',
  golden_evening: 'golden',
  blue_hour: 'blue',
  night: 'night'
}

export function sunWindowKindOf(timeOfDay: TimeOfDay): SunWindowKind | undefined {
  return SUN_WINDOW_KINDS[timeOfDay]
}

/** Where and in which light a planned scene is shot, from the production plan. */
export type PlannedScene = {
  location: ShootLocation
  timeOfDay: TimeOfDay
}

/** A planned outdoor scene, with the setup it shares with other scenes at the same place. */
export type ShootPlacement = PlannedScene & {
  /** The location's name, so the same place written in two scripts is one location. */
  locationName: string
  /** The setup of plan 8.1 with its location; scenes with the same key are filmed together. */
  groupKey: string
}

export type FilmingTake = {
  /** Unique across the day; also the `scene` value of the page address. */
  key: string
  scriptId: string
  scriptTitle: string
  sceneId: string
  /** Position in the script, which is also its position in the edit. */
  order: number
  scene: ScriptScene
  shot: ShotId
  setup: FilmingSetup
  /** Set for a scene whose location is in the production plan, indoors or outdoors. */
  planned?: PlannedScene
  /** Set only for a planned scene outdoors, which is grouped with the scenes of its setup. */
  shoot?: ShootPlacement
}

export type FilmingPosition = {
  key: string
  shot: ShotId
  setup: FilmingSetup
  takes: FilmingTake[]
  /** Set only for a planned outdoor setup, with the sun window it needs on the chosen day. */
  shoot?: ShootPlacement & { light: LightCheck }
}

/** Light order within a location: golden hour before blue, night last. */
const LIGHT_ORDER: Record<TimeOfDay, number> = {
  golden_morning: 0,
  indoor: 1,
  day: 1,
  golden_evening: 2,
  blue_hour: 3,
  night: 4
}

/** The light a scene is filmed in: its time and source, or the old lighting token of a script without a plan. */
function lightKey(scene: ScriptScene) {
  const shoot = scene.shoot
  return shoot ? [shoot.time_of_day, shoot.light.source].join(':') : (scene.lighting ?? '')
}

/** The camera a take films with: its device, format and the lens it uses for this shot. */
function cameraKeyOf({ shot, setup }: Pick<FilmingTake, 'shot' | 'setup'>): string {
  const lens =
    setup.device === 'phone'
      ? activePhoneLens(shot, setup)
      : setup.device === 'camera'
        ? `${setup.sensor}-${setup.focalLength}`
        : ''
  return [setup.device, setup.format, lens].join('|')
}

/** Scenes share a camera position only when the camera, the shot and the light match. */
function positionKey(take: FilmingTake) {
  return [cameraKeyOf(take), take.shot, lightKey(take.scene)].join('|')
}

/** Name of a location, so the same place written in two scripts is one location. */
function locationNameOf(location: ShootLocation): string {
  return location.label.trim().toLowerCase() || location.id
}

/** The planned part of the setup of plan 8.1: the motion, operator and rig, and where and when it is shot. */
function setupKeyOf(shoot: Shoot, location: ShootLocation): string {
  const { motion } = shoot
  const params = [
    motion.params.distance_m,
    motion.params.angle_deg,
    motion.params.side,
    motion.keyframes ? JSON.stringify(motion.keyframes) : ''
  ]
  return [
    motion.rig,
    motion.operator.kind,
    motion.preset,
    params.join('/'),
    location.place,
    shoot.time_of_day
  ].join('|')
}

/** Adds the planned location of a take; only a planned outdoor scene also gets a setup to group with others. */
function placeTake(take: FilmingTake, production: Production | undefined): FilmingTake {
  const shoot = take.scene.shoot
  const location = production?.locations.find((item) => item.id === shoot?.location_id)
  if (!shoot || !location) return take
  const planned: PlannedScene = { location, timeOfDay: shoot.time_of_day }
  if (!isOutdoorLocation(location)) return { ...take, planned }
  const locationName = locationNameOf(location)
  const groupKey = `${locationName}|${cameraKeyOf(take)}|${setupKeyOf(shoot, location)}`
  return { ...take, planned, shoot: { ...planned, locationName, groupKey } }
}

export function filmingTakes(script: ScriptRecord): FilmingTake[] {
  const setup = normalizeFilmingSetup(script.snapshot?.setup)
  const production = script.snapshot?.production
  return (script.snapshot?.scenes ?? []).map((scene, order) => {
    const sceneId = sceneKey(scene)
    const take: FilmingTake = {
      key: `${script.id}.${sceneId}`,
      scriptId: script.id,
      scriptTitle: script.title,
      sceneId,
      order,
      scene,
      shot: resolveShot(scene),
      setup
    }
    return placeTake(take, production)
  })
}

/** The lens the take was filmed with: the phone lens, or the camera focal length in millimetres. */
export function lensOf(take: FilmingTake): string {
  return take.setup.device === 'phone'
    ? activePhoneLens(take.shot, take.setup)
    : `${take.setup.focalLength}mm`
}

/** The date and city of the day: the first script that chose a date. Scripts without one give no sun. */
export function shootDateOf(scripts: ScriptRecord[]): ShootDate | null {
  for (const script of scripts) {
    const production = normalizeProduction(script.snapshot?.production)
    if (production.date) return { date: production.date, cityId: production.city_id }
  }
  return null
}

function positionOf(key: string, take: FilmingTake, daylight: Daylight | null): FilmingPosition {
  const position: FilmingPosition = { key, shot: take.shot, setup: take.setup, takes: [take] }
  if (take.shoot) position.shoot = { ...take.shoot, light: lightCheck(take.shoot.timeOfDay, daylight) }
  return position
}

/**
 * Every location of the day in the order the scripts plan them, each name once: a
 * location written in two scripts keeps the place of its first appearance.
 */
function locationRanksOf(scripts: ScriptRecord[]): Map<string, number> {
  const ranks = new Map<string, number>()
  for (const script of scripts) {
    for (const location of script.snapshot?.production?.locations ?? []) {
      const name = locationNameOf(location)
      if (!ranks.has(name)) ranks.set(name, ranks.size)
    }
  }
  return ranks
}

/**
 * Planned outdoor setups come after the camera-only positions. They are ordered by
 * the location's rank on the day, then by light.
 */
function orderShootPositions(positions: FilmingPosition[], ranks: Map<string, number>): FilmingPosition[] {
  const rankOf = (position: FilmingPosition) => ranks.get(position.shoot?.locationName ?? '') ?? 0
  const lightOf = (position: FilmingPosition) => LIGHT_ORDER[position.shoot?.timeOfDay ?? 'day']
  const planned = positions
    .filter((position) => position.shoot)
    .sort((a, b) => rankOf(a) - rankOf(b) || lightOf(a) - lightOf(b))
  return [...positions.filter((position) => !position.shoot), ...planned]
}

/**
 * Camera positions with all of their scenes. Planned setups group by their full
 * setup and location. A chosen day says which sun window each planned setup needs.
 */
export function filmingPositions(scripts: ScriptRecord[], daylight: Daylight | null = null): FilmingPosition[] {
  const positions = new Map<string, FilmingPosition>()
  for (const take of scripts.flatMap(filmingTakes)) {
    const key = take.shoot ? `shoot:${take.shoot.groupKey}` : positionKey(take)
    const position = positions.get(key)
    if (position) position.takes.push(take)
    else positions.set(key, positionOf(key, take, daylight))
  }
  return orderShootPositions([...positions.values()], locationRanksOf(scripts))
}

/** The next scene left to film after `current`, starting over at the end of the day. */
export function nextTake(
  takes: FilmingTake[],
  isFilmed: (take: FilmingTake) => boolean,
  current?: string
): FilmingTake | undefined {
  const start = takes.findIndex((take) => take.key === current) + 1
  return [...takes.slice(start), ...takes.slice(0, start)].find(
    (take) => take.key !== current && !isFilmed(take)
  )
}

const EDIT_LANGUAGES = ['ro', 'en']
const EDIT_SECONDS = { min: 15, max: 90 }

/** Settings the edit takes from the script, within what the editor accepts. */
export function filmingEditSettings(script: ScriptRecord) {
  return {
    clip_count: 1,
    preserve_order: true,
    aspect_ratio: normalizeFilmingSetup(script.snapshot?.setup).format as string,
    language: EDIT_LANGUAGES.includes(script.language) ? script.language : 'auto',
    target_seconds: Math.min(
      EDIT_SECONDS.max,
      Math.max(EDIT_SECONDS.min, script.targetDurationSeconds)
    )
  }
}

export function filmingHref(scriptIds: string[], scene?: string) {
  const params = new URLSearchParams({ scripts: scriptIds.join(',') })
  if (scene) params.set('scene', scene)
  return `/dashboard/script-generator/film?${params}`
}

export function parseFilmingScripts(value: string | null) {
  const ids = (value ?? '').split(',').filter((id) => /^[0-9a-f-]{36}$/i.test(id))
  return [...new Set(ids)].slice(0, MAX_FILMING_SCRIPTS)
}

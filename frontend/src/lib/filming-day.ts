import { type FilmingSetup, type ShotId, activePhoneLens, normalizeFilmingSetup, resolveShot } from './filming-setup'
import { type ScriptRecord, type ScriptScene, sceneKey } from './scripts-workspace'

/*
 * A filming day takes the scenes of one or more scripts and puts those filmed
 * from the same camera position next to each other, so the camera moves less.
 */

export const MAX_FILMING_SCRIPTS = 10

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
}

export type FilmingPosition = { key: string; shot: ShotId; setup: FilmingSetup; takes: FilmingTake[] }

/** The light a scene is filmed in: its time and source, or the old lighting token of a script without a plan. */
function lightKey(scene: ScriptScene) {
  const shoot = scene.shoot
  return shoot ? [shoot.time_of_day, shoot.light.source].join(':') : (scene.lighting ?? '')
}

/** Scenes share a camera position only when the camera, the shot and the light match. */
function positionKey({ shot, setup, scene }: FilmingTake) {
  const lens =
    setup.device === 'phone'
      ? activePhoneLens(shot, setup)
      : setup.device === 'camera'
        ? `${setup.sensor}-${setup.focalLength}`
        : ''
  return [setup.device, setup.format, lens, shot, lightKey(scene)].join('|')
}

export function filmingTakes(script: ScriptRecord): FilmingTake[] {
  const setup = normalizeFilmingSetup(script.snapshot?.setup)
  return (script.snapshot?.scenes ?? []).map((scene, order) => {
    const sceneId = sceneKey(scene)
    return {
      key: `${script.id}.${sceneId}`,
      scriptId: script.id,
      scriptTitle: script.title,
      sceneId,
      order,
      scene,
      shot: resolveShot(scene),
      setup
    }
  })
}

/** Camera positions in the order they first appear, each with all of its scenes. */
export function filmingPositions(scripts: ScriptRecord[]): FilmingPosition[] {
  const positions = new Map<string, FilmingPosition>()
  for (const take of scripts.flatMap(filmingTakes)) {
    const key = positionKey(take)
    const position = positions.get(key)
    if (position) position.takes.push(take)
    else positions.set(key, { key, shot: take.shot, setup: take.setup, takes: [take] })
  }
  return [...positions.values()]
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

import type { LightKit, LightPresetTable } from './light-presets'
import type { GeneratedScript } from './scripts-workspace'
import type { Hazard, Shoot, ShootLocation } from './shoot'
import type { DayNeeds } from './storage-estimate'

/** Always worth checking before any shoot. */
export const GEAR_CHECKS = ['battery', 'storage', 'lens'] as const
/** Outdoors or in a public place, the location brings its own checks. */
export const PLACE_CHECKS = ['permission', 'consent', 'weather', 'wind', 'powerBank'] as const
/** A minor in frame of a public location cannot be filmed without a guardian's written consent. */
export const GUARDIAN_CHECK = 'guardian'
/**
 * Gear for a day with shoot scenes: lens wipes, room tone, the microphone and a parallel phone,
 * a clap for separate sound, tripod weight and a power bank indoors.
 */
export const SHOOT_GEAR_CHECKS = [
  'wipes',
  'roomTone',
  'microphone',
  'backupPhone',
  'clap',
  'tripodWeight',
  'powerBank'
] as const
/** A location visit before the day, for a day with shoot scenes. */
export const SHOOT_PLACE_CHECKS = ['recce'] as const
/** A location with a busy crowd needs someone to keep the frame clear of passers-by. */
export const CROWD_CHECK = 'crowd'

export type GearCheck = (typeof GEAR_CHECKS)[number] | (typeof SHOOT_GEAR_CHECKS)[number] | LightKit
export type PlaceCheck = (typeof PLACE_CHECKS)[number] | (typeof SHOOT_PLACE_CHECKS)[number] | typeof CROWD_CHECK

/** A planning figure shown next to a gear item: the storage a day's takes need, or the battery time. */
export type ChecklistEstimate = { kind: 'storage'; gigabytes: number } | { kind: 'battery'; minutes: number }

export type ChecklistItem =
  | { id: string; section: 'gear'; check: GearCheck; estimate?: ChecklistEstimate }
  | { id: string; section: 'place'; check: PlaceCheck }
  | { id: typeof GUARDIAN_CHECK; section: 'place'; check: typeof GUARDIAN_CHECK; blocking: true }
  | { id: string; section: 'place'; hazard: Hazard }
  | { id: string; section: 'gear' | 'tips'; text: string }

type ChecklistScript = {
  snapshot?: Partial<
    Pick<GeneratedScript, 'equipment_suggestions' | 'filming_tips' | 'setup' | 'production' | 'scenes'>
  >
}

type ChecklistSnapshot = NonNullable<ChecklistScript['snapshot']>

/** What the checklist needs from the rest of the app: the light table, the day's estimate and the place rule. */
export type ChecklistContext = {
  presets: LightPresetTable
  needs: DayNeeds | null
  /** True for a location that needs a permit and weather checks (see isOutdoorLocation). */
  isOutdoor: (location: ShootLocation) => boolean
}

/** Microphones that record apart from the camera, so the clap is needed for sync. */
const SEPARATE_RECORDER_MICS: readonly string[] = ['lav_wireless', 'shotgun', 'boom']
/** Captures whose sound is recorded live with the scene. */
const LIVE_CAPTURES: readonly string[] = ['live_sync', 'live_backup']
const TRIPOD_RIGS: readonly string[] = ['tripod', 'fixed_stand']
/** The hazard value of a scene with none; it is stored in the plan but is not a checklist item. */
const NO_HAZARD = 'none'

/** A plan with a location marked public, or a script saved with the older place setting. */
function isPublicShoot({ production, setup }: ChecklistSnapshot) {
  if (production) return production.locations.some((location) => location.public)
  return setup?.place === 'public'
}

/** A plan with an outdoor location, or a script saved with the older public setting. */
function isOutdoorShoot(snapshot: ChecklistSnapshot, isOutdoor: ChecklistContext['isOutdoor']) {
  if (snapshot.production) return snapshot.production.locations.some(isOutdoor)
  return snapshot.setup?.place === 'public'
}

/** Ids of the locations with a busy crowd, across every script of the day. */
function busyLocationIds(snapshots: ChecklistSnapshot[]): Set<string> {
  return new Set(
    snapshots.flatMap((snapshot) =>
      (snapshot.production?.locations ?? []).filter((location) => location.crowd === 'busy').map((location) => location.id)
    )
  )
}

function hasMinorInPublic(snapshot: ChecklistSnapshot) {
  return snapshot.production?.talent_minor === true && isPublicShoot(snapshot)
}

/** The shoot blocks of every scene of the scripts. */
function shootsOf(snapshots: ChecklistSnapshot[]): Shoot[] {
  return snapshots.flatMap((snapshot) => (snapshot.scenes ?? []).flatMap((scene) => (scene.shoot ? [scene.shoot] : [])))
}

/** The kit of every light the scenes with a shoot block are filmed in, each item once. */
function scenesKit(snapshots: ChecklistSnapshot[], presets: LightPresetTable): LightKit[] {
  const kit = new Set<LightKit>()
  for (const scene of snapshots.flatMap((snapshot) => snapshot.scenes ?? [])) {
    const source = scene.shoot?.light.source
    if (!source) continue
    for (const item of presets[source]?.kit ?? []) kit.add(item)
  }
  return [...kit]
}

/** An always-on gear item; battery and storage carry their planning figure when the day has shoot scenes. */
function gearItem(check: (typeof GEAR_CHECKS)[number], needs: DayNeeds | null): ChecklistItem {
  if (needs && check === 'storage') {
    return { id: check, section: 'gear', check, estimate: { kind: 'storage', gigabytes: needs.storageGigabytes } }
  }
  if (needs && check === 'battery') {
    return { id: check, section: 'gear', check, estimate: { kind: 'battery', minutes: needs.batteryMinutes } }
  }
  return { id: check, section: 'gear', check }
}

function needsSeparateSound(shoot: Shoot): boolean {
  return shoot.audio?.capture === 'live_backup' || SEPARATE_RECORDER_MICS.includes(shoot.audio?.mic)
}

/** The gear a day with shoot scenes needs beyond the basics, each derived from the scenes that need it. */
function shootGearChecks(shoots: Shoot[], outdoorDay: boolean): GearCheck[] {
  const checks: GearCheck[] = ['wipes', 'roomTone', 'microphone']
  if (shoots.some((shoot) => LIVE_CAPTURES.includes(shoot.audio?.capture))) checks.push('backupPhone')
  if (shoots.some(needsSeparateSound)) checks.push('clap')
  if (shoots.some((shoot) => TRIPOD_RIGS.includes(shoot.motion?.rig))) checks.push('tripodWeight')
  if (!outdoorDay) checks.push('powerBank')
  return checks
}

/** One item per hazard the shoot blocks name, each once. A stored plan keeps "none" for a scene without hazards. */
function hazardItems(shoots: Shoot[]): ChecklistItem[] {
  const named = shoots.flatMap((shoot) => shoot.hazards ?? []) as string[]
  const hazards = new Set(named.filter((hazard) => hazard !== NO_HAZARD) as Hazard[])
  return [...hazards].map((hazard) => ({ id: `hazard:${hazard}`, section: 'place' as const, hazard }))
}

/**
 * What to prepare for the scripts of one filming day, each item once. `context` supplies the
 * light table, the day's storage and battery estimate (shown only on a day with shoot scenes)
 * and the outdoor rule of the locations.
 */
export function filmingChecklist(scripts: ChecklistScript[], context: ChecklistContext): ChecklistItem[] {
  const { presets, needs, isOutdoor } = context
  const snapshots = scripts.map(({ snapshot }) => snapshot ?? {})
  const shoots = shootsOf(snapshots)
  const isShootDay = shoots.length > 0
  const outdoorDay = snapshots.some((snapshot) => isOutdoorShoot(snapshot, isOutdoor))
  const items: ChecklistItem[] = GEAR_CHECKS.map((check) => gearItem(check, isShootDay ? needs : null))
  const seen = new Set<string>()
  const written = (section: 'gear' | 'tips', values: unknown) => {
    for (const value of Array.isArray(values) ? values : []) {
      if (typeof value !== 'string') continue
      const text = value.trim()
      const id = `${section}:${text.toLocaleLowerCase()}`
      if (!text || seen.has(id)) continue
      seen.add(id)
      items.push({ id, section, text })
    }
  }
  for (const check of scenesKit(snapshots, presets)) {
    items.push({ id: `kit:${check}`, section: 'gear', check })
  }
  for (const snapshot of snapshots) written('gear', snapshot.equipment_suggestions)
  if (isShootDay) items.push(...shootGearChecks(shoots, outdoorDay).map((check) => ({ id: check, section: 'gear' as const, check })))
  if (outdoorDay) {
    items.push(...PLACE_CHECKS.map((check) => ({ id: check, section: 'place' as const, check })))
  }
  if (isShootDay) {
    items.push(...SHOOT_PLACE_CHECKS.map((check) => ({ id: check, section: 'place' as const, check })))
    items.push(...hazardItems(shoots))
  }
  const busyLocations = busyLocationIds(snapshots)
  if (isShootDay && shoots.some((shoot) => busyLocations.has(shoot.location_id))) {
    items.push({ id: CROWD_CHECK, section: 'place', check: CROWD_CHECK })
  }
  if (snapshots.some(hasMinorInPublic)) {
    items.push({ id: GUARDIAN_CHECK, section: 'place', check: GUARDIAN_CHECK, blocking: true })
  }
  for (const snapshot of snapshots) written('tips', snapshot.filming_tips)
  return items
}

import type { Shoot, ShootLocation } from './shoot'

/*
 * What a filming day needs signed before it can be marked finished: a warning and
 * a tick for identifiable people, a guardian's consent for minors, and a permit for
 * each location where a filmed scene requires one. Minors at a public location also
 * block scheduling their scenes until the consent is signed.
 */

export type ReleaseKind = 'identifiable_people' | 'guardian' | 'location_permit'

/** `signed` is set by the person (a tick or a signed form), or by the plan for a granted permit. */
export type ReleaseStatus = 'missing' | 'signed'

export type ReleaseScene = { key: string; locationId: string; shoot?: Shoot }

export type ReleaseRequirement = {
  id: string
  kind: ReleaseKind
  status: ReleaseStatus
  /** The scenes that need this release. */
  sceneKeys: string[]
  /** Scenes that cannot be scheduled until this release is signed. */
  blockedSceneKeys: string[]
  locationId?: string
}

export type ReleaseState = {
  requirements: ReleaseRequirement[]
  /** Ids of the requirements the person has ticked or signed. */
  signed: ReadonlySet<string>
}

export type FinishCheck = {
  canFinish: boolean
  missing: ReleaseRequirement[]
}

/** The guardian requirement has one id for the whole day. */
export const GUARDIAN_RELEASE_ID = 'guardian'

function identifiablePeopleRequirement(scene: ReleaseScene): ReleaseRequirement | null {
  if (!scene.shoot || scene.shoot.subjects.bystanders === 'none') return null
  return {
    id: `people:${scene.key}`,
    kind: 'identifiable_people',
    status: 'missing',
    sceneKeys: [scene.key],
    blockedSceneKeys: []
  }
}

/** A minor is in the talent for the whole day, or in a scene that declares one in frame. */
function minorScenesOf(scenes: ReleaseScene[], talentMinor: boolean): ReleaseScene[] {
  return scenes.filter((scene) => talentMinor || scene.shoot?.subjects.minor_present === true)
}

function guardianRequirement(
  scenes: ReleaseScene[],
  locations: ShootLocation[],
  talentMinor: boolean
): ReleaseRequirement | null {
  const minorScenes = minorScenesOf(scenes, talentMinor)
  if (minorScenes.length === 0) return null
  const publicLocationIds = new Set(locations.filter((location) => location.public).map((location) => location.id))
  return {
    id: GUARDIAN_RELEASE_ID,
    kind: 'guardian',
    status: 'missing',
    sceneKeys: minorScenes.map((scene) => scene.key),
    blockedSceneKeys: minorScenes.filter((scene) => publicLocationIds.has(scene.locationId)).map((scene) => scene.key)
  }
}

/**
 * A location needs a permit only when one of its filmed scenes requires it (tripod, slider,
 * helpers or kit light outdoors); a granted permit is signed.
 */
function permitRequirements(scenes: ReleaseScene[], locations: ShootLocation[]): ReleaseRequirement[] {
  return locations.flatMap((location) => {
    if (location.permit_status === 'none_needed') return []
    const sceneKeys = scenes
      .filter((scene) => scene.locationId === location.id && scene.shoot?.requires_permit === true)
      .map((scene) => scene.key)
    if (sceneKeys.length === 0) return []
    return [
      {
        id: `permit:${location.id}`,
        kind: 'location_permit' as const,
        status: location.permit_status === 'granted' ? ('signed' as const) : ('missing' as const),
        sceneKeys,
        blockedSceneKeys: [],
        locationId: location.id
      }
    ]
  })
}

/** Every release the filmed scenes and their locations need. Scenes without a shoot block need none. */
export function releaseRequirements(
  scenes: ReleaseScene[],
  locations: ShootLocation[],
  talentMinor: boolean
): ReleaseRequirement[] {
  const filmed = scenes.filter((scene) => scene.shoot !== undefined)
  const people = filmed.map(identifiablePeopleRequirement).filter((item) => item !== null)
  const guardian = guardianRequirement(filmed, locations, talentMinor)
  return [...people, ...(guardian ? [guardian] : []), ...permitRequirements(filmed, locations)]
}

function statusOf(requirement: ReleaseRequirement, signed: ReadonlySet<string>): ReleaseStatus {
  return requirement.status === 'signed' || signed.has(requirement.id) ? 'signed' : 'missing'
}

/** The releases still missing, in the order the requirements were given. */
export function missingReleases(state: ReleaseState): ReleaseRequirement[] {
  return state.requirements.filter((requirement) => statusOf(requirement, state.signed) === 'missing')
}

/** The day can be marked finished only when no release is missing; the missing ones are returned for the list. */
export function canFinishDay(state: ReleaseState): FinishCheck {
  const missing = missingReleases(state)
  return { canFinish: missing.length === 0, missing }
}

/** True while a scene waits for a guardian's consent, so it cannot be scheduled. */
export function isSchedulingBlocked(state: ReleaseState, sceneKey: string): boolean {
  return state.requirements.some(
    (requirement) =>
      requirement.blockedSceneKeys.includes(sceneKey) && statusOf(requirement, state.signed) === 'missing'
  )
}

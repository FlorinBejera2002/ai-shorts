import type { LightKit, LightPresetTable } from './light-presets'
import type { GeneratedScript } from './scripts-workspace'

/** Always worth checking before any shoot. */
export const GEAR_CHECKS = ['battery', 'storage', 'lens'] as const
/** Outdoors or in a public place, the location brings its own checks. */
export const PLACE_CHECKS = ['permission', 'consent', 'weather', 'wind', 'powerBank'] as const
/** A minor in frame of a public location cannot be filmed without a guardian's written consent. */
export const GUARDIAN_CHECK = 'guardian'

export type GearCheck = (typeof GEAR_CHECKS)[number] | LightKit
export type PlaceCheck = (typeof PLACE_CHECKS)[number]

export type ChecklistItem =
  | { id: string; section: 'gear'; check: GearCheck }
  | { id: string; section: 'place'; check: PlaceCheck }
  | { id: typeof GUARDIAN_CHECK; section: 'place'; check: typeof GUARDIAN_CHECK; blocking: true }
  | { id: string; section: 'gear' | 'tips'; text: string }

type ChecklistScript = {
  snapshot?: Partial<
    Pick<GeneratedScript, 'equipment_suggestions' | 'filming_tips' | 'setup' | 'production' | 'scenes'>
  >
}

type ChecklistSnapshot = NonNullable<ChecklistScript['snapshot']>

/** A plan with a location marked public, or a script saved with the older place setting. */
function isPublicShoot({ production, setup }: ChecklistSnapshot) {
  if (production) return production.locations.some((location) => location.public)
  return setup?.place === 'public'
}

function hasMinorInPublic(snapshot: ChecklistSnapshot) {
  return snapshot.production?.talent_minor === true && isPublicShoot(snapshot)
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

/**
 * What to prepare for the scripts of one filming day, each item once. `presets` is the
 * light table of light-presets.ts; it supplies the kit of the scenes with a shoot plan.
 */
export function filmingChecklist(scripts: ChecklistScript[], presets: LightPresetTable): ChecklistItem[] {
  const items: ChecklistItem[] = GEAR_CHECKS.map((check) => ({ id: check, section: 'gear', check }))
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
  const snapshots = scripts.map(({ snapshot }) => snapshot ?? {})
  for (const check of scenesKit(snapshots, presets)) {
    items.push({ id: `kit:${check}`, section: 'gear', check })
  }
  for (const snapshot of snapshots) written('gear', snapshot.equipment_suggestions)
  if (snapshots.some(isPublicShoot)) {
    items.push(...PLACE_CHECKS.map((check) => ({ id: check, section: 'place' as const, check })))
  }
  if (snapshots.some(hasMinorInPublic)) {
    items.push({ id: GUARDIAN_CHECK, section: 'place', check: GUARDIAN_CHECK, blocking: true })
  }
  for (const snapshot of snapshots) written('tips', snapshot.filming_tips)
  return items
}

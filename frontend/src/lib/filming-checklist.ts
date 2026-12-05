import type { GeneratedScript } from './scripts-workspace'

/** Always worth checking before any shoot. */
export const GEAR_CHECKS = ['battery', 'storage', 'lens'] as const
/** Outdoors or in a public place, the location brings its own checks. */
export const PLACE_CHECKS = ['permission', 'consent', 'weather', 'wind', 'powerBank'] as const

export type GearCheck = (typeof GEAR_CHECKS)[number]
export type PlaceCheck = (typeof PLACE_CHECKS)[number]

export type ChecklistItem =
  | { id: string; section: 'gear'; check: GearCheck }
  | { id: string; section: 'place'; check: PlaceCheck }
  | { id: string; section: 'gear' | 'tips'; text: string }

type ChecklistScript = { snapshot?: Partial<Pick<GeneratedScript, 'equipment_suggestions' | 'filming_tips' | 'setup'>> }

/** What to prepare for the scripts of one filming day, each item once. */
export function filmingChecklist(scripts: ChecklistScript[]): ChecklistItem[] {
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
  for (const { snapshot } of scripts) written('gear', snapshot?.equipment_suggestions)
  if (scripts.some(({ snapshot }) => snapshot?.setup?.place === 'public')) {
    items.push(...PLACE_CHECKS.map((check) => ({ id: check, section: 'place' as const, check })))
  }
  for (const { snapshot } of scripts) written('tips', snapshot?.filming_tips)
  return items
}

import type { FilmingTake } from './filming-day'

/*
 * How a filmed take was made, stored with its video in the story project so a
 * later filter can find takes by place, light, crew or gear. Every value is a
 * token from the filming plan, never free text.
 */

export type TakeMetadata = {
  place?: string
  time_of_day?: string
  operator?: string
  bystanders?: string
  lens?: string
  rig?: string
}

/** The metadata of one take. `lens` is the lens the take was filmed with, given by the caller. */
export function takeMetadataOf(take: FilmingTake, lens: string): TakeMetadata {
  const shoot = take.scene.shoot
  const metadata: TakeMetadata = {
    place: take.planned?.location.place,
    time_of_day: take.planned?.timeOfDay,
    operator: shoot?.motion.operator.kind,
    bystanders: shoot?.subjects.bystanders,
    lens,
    rig: shoot?.motion.rig
  }
  // Only the values a take has are kept, so a legacy take stores no empty plan fields.
  return Object.fromEntries(Object.entries(metadata).filter(([, value]) => value !== undefined))
}

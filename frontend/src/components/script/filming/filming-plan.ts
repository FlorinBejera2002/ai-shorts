import { cleanDialogue } from '../shooting-coach-utils'
import { type AdrItem, adrItemsOf } from '@/lib/adr-list'
import { isNoisyAudio } from '@/lib/audio-status'
import { type FilmingTake, type PlannedScene } from '@/lib/filming-day'
import {
  type OverflowReason,
  type PlannedSlot,
  type PlannerDay,
  type PlannerScene,
  planFilmingDays
} from '@/lib/day-planner'
import { filmingDaylight, type ShootDate } from '@/lib/filming-schedule'
import { type ShootLocation } from '@/lib/shoot'
import { type ReleaseState, isSchedulingBlocked, releaseRequirements } from '@/lib/release-tracker'
import { TAKES_PER_SCENE } from '@/lib/storage-estimate'
import type { ScriptRecord } from '@/lib/scripts-workspace'
import type { TimeWindow } from '@/lib/sun-position'

/*
 * The filming day as data: the planned order of its scenes, the releases the day
 * needs and the ADR lines. Pure functions of the takes and the person's choices, so
 * the view only renders them.
 */

/** The day starts at this wall-clock hour in the city's time zone. */
const PLAN_START_HOUR = 8
/** Setup and breaks of one scene, added to its filming time for the planner. */
const SCENE_SETUP_MINUTES = 10
const SECONDS_PER_MINUTE = 60
const MS_PER_SECOND = 1000

/** The order of permit statuses from the most to the least permitted; the stricter one applies to a merged location. */
const PERMIT_STRICTNESS: Record<ShootLocation['permit_status'], number> = {
  none_needed: 3,
  granted: 2,
  requested: 1,
  unknown: 0
}

export type ScheduleRow =
  | { kind: 'scene'; take: FilmingTake; start: Date; end: Date }
  | { kind: 'travel' | 'break'; start: Date; end: Date }

/** A scene that is not placed on its day, with the reason it waits. */
export type ScheduleBlock = {
  take: FilmingTake
  reason: OverflowReason | 'guardian'
  window?: TimeWindow
}

export type ScheduleDay = {
  day: number
  /** The calendar date of the day, as YYYY-MM-DD. */
  date: string
  rows: ScheduleRow[]
  blocked: ScheduleBlock[]
}

export type FilmingSchedule = { timeZone: string; days: ScheduleDay[] }

/** The day a scene is on: the day it was moved to, or the first day. */
export function dayOfTake(days: Readonly<Record<string, number>>, take: FilmingTake): number {
  return days[take.key] ?? 1
}

/** A location is one place however many scripts write it, so it is named by its label. */
export function planLocationKey(planned: PlannedScene): string {
  return planned.location.label.trim().toLowerCase() || planned.location.id
}

/** One location from the same place written by several scripts: public if any copy is, with the stricter permit. */
function mergeLocations(first: ShootLocation, second: ShootLocation): ShootLocation {
  const stricter = PERMIT_STRICTNESS[first.permit_status] <= PERMIT_STRICTNESS[second.permit_status]
  return {
    ...first,
    public: first.public || second.public,
    permit_status: stricter ? first.permit_status : second.permit_status
  }
}

/** The planned locations of the takes, each once and with the key the planning uses as its id. */
function planLocationsOf(takes: FilmingTake[]): ShootLocation[] {
  const byKey = new Map<string, ShootLocation>()
  for (const take of takes) {
    if (!take.planned) continue
    const key = planLocationKey(take.planned)
    const location: ShootLocation = { ...take.planned.location, id: key }
    const earlier = byKey.get(key)
    byKey.set(key, earlier ? mergeLocations(earlier, location) : location)
  }
  return [...byKey.values()]
}

/** The name of each planned location, by the key the planning uses. */
export function planLocationNamesOf(takes: FilmingTake[]): Map<string, string> {
  return new Map(planLocationsOf(takes).map((location) => [location.id, location.label.trim()]))
}

/** Releases the filmed scenes need, with the ticks the person has given. */
export function releaseStateOf(
  takes: FilmingTake[],
  scripts: ScriptRecord[],
  signed: readonly string[]
): ReleaseState {
  const scenes = takes.flatMap((take) =>
    take.scene.shoot
      ? [{ key: take.key, locationId: take.planned ? planLocationKey(take.planned) : '', shoot: take.scene.shoot }]
      : []
  )
  const talentMinor = scripts.some((script) => script.snapshot?.production?.talent_minor === true)
  return {
    requirements: releaseRequirements(scenes, planLocationsOf(takes), talentMinor),
    signed: new Set(signed)
  }
}

/** The ADR lines of the filmed scenes: speech recorded live in a noisy place, as the coach sound band reads it. */
export function adrItemsOfTakes(takes: FilmingTake[]): AdrItem[] {
  const scenes = takes.flatMap((take) => {
    const shoot = take.scene.shoot
    if (!shoot) return []
    return [
      {
        key: take.key,
        dialogue: cleanDialogue(take.scene.dialogue),
        capture: shoot.audio.capture,
        noisy: isNoisyAudio(shoot.audio.noise)
      }
    ]
  })
  return adrItemsOf(scenes)
}

/** The planner's time for a scene: its setup plus the takes it is filmed in. */
function sceneMinutesOf(take: FilmingTake): number {
  return SCENE_SETUP_MINUTES + Math.ceil((take.scene.duration_seconds * TAKES_PER_SCENE) / SECONDS_PER_MINUTE)
}

function addDays(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number]
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10)
}

/** The offset of a time zone from UTC at an instant, in milliseconds. */
function zoneOffsetMs(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric'
  }).formatToParts(instant)
  const part = (type: string) => Number(parts.find((item) => item.type === type)?.value)
  const wallClockMs = Date.UTC(part('year'), part('month') - 1, part('day'), part('hour'), part('minute'), part('second'))
  return wallClockMs - Math.floor(instant.getTime() / MS_PER_SECOND) * MS_PER_SECOND
}

/** The instant of a wall-clock hour on a date in a time zone. */
function zonedInstant(date: string, hour: number, timeZone: string): Date {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number]
  const wallClockMs = Date.UTC(year, month - 1, day, hour)
  return new Date(wallClockMs - zoneOffsetMs(new Date(wallClockMs), timeZone))
}

function rowOf(slot: PlannedSlot, takes: Map<string, FilmingTake>): ScheduleRow | null {
  if (slot.kind !== 'scene') return { kind: slot.kind, start: slot.start, end: slot.end }
  const take = takes.get(slot.sceneKey)
  return take ? { kind: 'scene', take, start: slot.start, end: slot.end } : null
}

/** The planner's days for each date of the shoot; a date without a sun still gets its start. */
function plannerDaysOf(shoot: ShootDate, dayCount: number, timeZone: string): PlannerDay[] {
  return Array.from({ length: dayCount }, (_, index) => {
    const date = addDays(shoot.date, index)
    const sun = filmingDaylight({ date, cityId: shoot.cityId })?.sun ?? null
    return { day: index + 1, startsAt: zonedInstant(date, PLAN_START_HOUR, timeZone), sun }
  })
}

type PlanInput = {
  takes: FilmingTake[]
  shoot: ShootDate | null
  days: Readonly<Record<string, number>>
  releases: ReleaseState
}

/**
 * The shoot's days in order. Scenes with a planned location are placed on their day;
 * a scene waiting for a guardian's consent is listed as blocked. Null without a date
 * or for a city the sun cannot be computed for.
 */
export function buildFilmingSchedule({ takes, shoot, days, releases }: PlanInput): FilmingSchedule | null {
  if (!shoot) return null
  const dayCount = Math.max(1, ...takes.map((take) => dayOfTake(days, take)))
  const timeZone = filmingDaylight(shoot)?.location.timeZone
  if (!timeZone) return null
  const plannerDays = plannerDaysOf(shoot, dayCount, timeZone)
  const takesByKey = new Map(takes.map((take) => [take.key, take]))
  const planned = takes.flatMap((take) => (take.planned ? [{ take, planned: take.planned }] : []))
  const blocked = planned.filter(({ take }) => isSchedulingBlocked(releases, take.key))
  const scenes: PlannerScene[] = planned
    .filter(({ take }) => !isSchedulingBlocked(releases, take.key))
    .map(({ take, planned: plannedScene }) => ({
      key: take.key,
      locationId: planLocationKey(plannedScene),
      timeOfDay: plannedScene.timeOfDay,
      minutes: sceneMinutesOf(take),
      day: dayOfTake(days, take)
    }))
  const planner = planFilmingDays({ scenes, days: plannerDays })

  return {
    timeZone,
    days: plannerDays.map((plannerDay) => {
      const planDay = planner.days.find((candidate) => candidate.day === plannerDay.day)
      const date = addDays(shoot.date, plannerDay.day - 1)
      const overflow = (planDay?.overflow ?? []).flatMap((item) => {
        const take = takesByKey.get(item.sceneKey)
        return take ? [{ take, reason: item.reason, window: item.window }] : []
      })
      const guardianBlocks = blocked
        .filter(({ take }) => dayOfTake(days, take) === plannerDay.day)
        .map(({ take }) => ({ take, reason: 'guardian' as const }))
      return {
        day: plannerDay.day,
        date,
        rows: (planDay?.slots ?? []).flatMap((slot) => {
          const row = rowOf(slot, takesByKey)
          return row ? [row] : []
        }),
        blocked: [...overflow, ...guardianBlocks]
      }
    })
  }
}

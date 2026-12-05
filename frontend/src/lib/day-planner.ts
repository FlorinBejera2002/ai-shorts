import type { TimeOfDay } from './shoot'
import type { SunDay, TimeWindow } from './sun-position'

/*
 * Orders the scenes of a filming day. Scenes are grouped by location and light, and
 * each location is visited once: its groups are kept together, in light order. Night
 * groups come last across the day. A group starts at its light window (golden, blue
 * or night) or at the day's start for indoor and daytime scenes. Travel and a
 * 15-minute break separate two locations. Scenes that cannot be shot inside their
 * window are reported as overflow instead of being squeezed in.
 *
 * Every group gets its position from explicit numeric keys, so the order is total
 * and does not depend on the order in which the comparator is called.
 */

export const BREAK_MINUTES = 15
export const DEFAULT_TRAVEL_MINUTES = 30
/** Setup and filming time of a scene when the plan has no estimate for it. */
export const DEFAULT_SCENE_MINUTES = 20

const MS_PER_MINUTE = 60_000
/** The order phase of night groups; night always comes last across the day. */
const NIGHT_PHASE = 3
/** Scenes without a manual day override are planned on the first day. */
const DEFAULT_DAY = 1

export type PlannerScene = {
  key: string
  locationId: string
  timeOfDay: TimeOfDay
  /** Setup and filming time in minutes; defaults to DEFAULT_SCENE_MINUTES. */
  minutes?: number
  /** Manual day override from "Mută pe ziua 2"; without it the scene is on day 1. */
  day?: number
}

/** One day of the shoot: when it starts and the sun of its date (null when no date is chosen). */
export type PlannerDay = { day: number; startsAt: Date; sun: SunDay | null }

export type DayPlannerInput = {
  scenes: PlannerScene[]
  days: PlannerDay[]
  travelMinutes?: number
}

export type PlannedSlot =
  | { kind: 'scene'; sceneKey: string; locationId: string; start: Date; end: Date }
  | { kind: 'travel'; fromLocationId: string; toLocationId: string; start: Date; end: Date }
  | { kind: 'break'; start: Date; end: Date }

export type OverflowReason = 'no_day' | 'no_date' | 'no_window' | 'outside_window'

export type OverflowScene = {
  sceneKey: string
  reason: OverflowReason
  /** The light window the scene had to fit in, for outside_window. */
  window?: TimeWindow
}

export type DayPlan = {
  day: number
  slots: PlannedSlot[]
  overflow: OverflowScene[]
}

export type DayPlannerResult = {
  days: DayPlan[]
  /** Scenes whose day does not exist on the plan. */
  unplaced: OverflowScene[]
}

type IndexedScene = { scene: PlannerScene; index: number }

/** Groups of one location and one light; a group is shot together and in one window. */
type Group = {
  locationId: string
  timeOfDay: TimeOfDay
  scenes: IndexedScene[]
  /** Set when the group cannot be placed at all, and every scene of it overflows. */
  missing: OverflowReason | null
  window: TimeWindow | null
  /** Night flag, location rank, phase, window start and first scene index; compared in this order. */
  order: [number, number, number, number, number]
}

/** Lights that depend on the sun: their scenes need a window on the day. */
function needsWindow(timeOfDay: TimeOfDay): boolean {
  return timeOfDay !== 'indoor' && timeOfDay !== 'day'
}

/** The sun window a light is shot in. Blue hour is the evening one when the date has it. */
function windowOf(timeOfDay: TimeOfDay, sun: SunDay): TimeWindow | null {
  switch (timeOfDay) {
    case 'golden_morning':
      return sun.goldenMorning
    case 'golden_evening':
      return sun.goldenEvening
    case 'blue_hour':
      return sun.blueEvening ?? sun.blueMorning
    case 'night':
      return sun.night
    case 'indoor':
    case 'day':
      return null
  }
}

/**
 * The order phase of a group: 0 for the morning windows, 1 for groups with no window,
 * 2 for the evening windows and 3 for night, so night always comes last.
 */
function phaseOf(timeOfDay: TimeOfDay, window: TimeWindow | null, sun: SunDay | null): number {
  if (timeOfDay === 'night') return NIGHT_PHASE
  if (!window || !sun) return 1
  return window.start.getTime() < sun.solarNoon.getTime() ? 0 : 2
}

/** The first appearance of each location among all scenes; the rank keeps each location's groups together. */
function locationRanksOf(scenes: PlannerScene[]): Map<string, number> {
  const ranks = new Map<string, number>()
  for (const scene of scenes) {
    if (!ranks.has(scene.locationId)) ranks.set(scene.locationId, ranks.size)
  }
  return ranks
}

function groupScenes(scenes: IndexedScene[]): IndexedScene[][] {
  const groups = new Map<string, IndexedScene[]>()
  for (const indexed of scenes) {
    const key = `${indexed.scene.locationId}|${indexed.scene.timeOfDay}`
    groups.set(key, [...(groups.get(key) ?? []), indexed])
  }
  return [...groups.values()]
}

function groupOf(scenes: IndexedScene[], day: PlannerDay, ranks: Map<string, number>): Group {
  const { locationId, timeOfDay } = scenes[0].scene
  const window = needsWindow(timeOfDay) && day.sun ? windowOf(timeOfDay, day.sun) : null
  let missing: OverflowReason | null = null
  if (needsWindow(timeOfDay)) {
    if (!day.sun) missing = 'no_date'
    else if (!window) missing = 'no_window'
  }
  const phase = phaseOf(timeOfDay, window, day.sun)
  const windowStart = window ? window.start.getTime() : 0
  const rank = ranks.get(locationId) ?? 0
  return {
    locationId,
    timeOfDay,
    scenes,
    missing,
    window,
    order: [phase === NIGHT_PHASE ? 1 : 0, rank, phase, windowStart, scenes[0].index]
  }
}

/** Compares two group orders field by field. The fields are fixed numbers, so the order is total and transitive. */
function compareGroups(a: Group, b: Group): number {
  for (let field = 0; field < a.order.length; field += 1) {
    const difference = a.order[field] - b.order[field]
    if (difference !== 0) return difference
  }
  return 0
}

function sceneMinutes(scene: PlannerScene): number {
  const minutes = scene.minutes
  return minutes !== undefined && Number.isFinite(minutes) && minutes > 0 ? minutes : DEFAULT_SCENE_MINUTES
}

/** The day's working state while scenes are placed one group after another. */
type DayState = {
  /** Time in milliseconds after which the next slot may start. */
  cursorMs: number
  locationId: string | null
  slots: PlannedSlot[]
  overflow: OverflowScene[]
}

function pushOverflow(state: DayState, scene: PlannerScene, reason: OverflowReason, window?: TimeWindow) {
  state.overflow.push(window ? { sceneKey: scene.key, reason, window } : { sceneKey: scene.key, reason })
}

/** Places the scenes of one group, scene by scene, inside its window; a scene that does not fit overflows. */
function placeGroup(group: Group, state: DayState, travelMinutes: number) {
  if (group.missing) {
    for (const { scene } of group.scenes) pushOverflow(state, scene, group.missing)
    return
  }
  const fromLocationId = state.locationId
  const moving = fromLocationId !== null && fromLocationId !== group.locationId
  const travelMs = moving ? (travelMinutes + BREAK_MINUTES) * MS_PER_MINUTE : 0
  const placed: { scene: PlannerScene; startMs: number; endMs: number }[] = []
  let cursorMs = state.cursorMs + travelMs
  for (const { scene } of group.scenes) {
    const startMs = group.window ? Math.max(cursorMs, group.window.start.getTime()) : cursorMs
    const endMs = startMs + sceneMinutes(scene) * MS_PER_MINUTE
    if (group.window && endMs > group.window.end.getTime()) {
      pushOverflow(state, scene, 'outside_window', group.window)
      continue
    }
    placed.push({ scene, startMs, endMs })
    cursorMs = endMs
  }
  if (placed.length === 0) return
  if (moving && fromLocationId !== null) {
    const travelEndMs = state.cursorMs + travelMinutes * MS_PER_MINUTE
    state.slots.push({
      kind: 'travel',
      fromLocationId,
      toLocationId: group.locationId,
      start: new Date(state.cursorMs),
      end: new Date(travelEndMs)
    })
    const breakEndMs = travelEndMs + BREAK_MINUTES * MS_PER_MINUTE
    state.slots.push({ kind: 'break', start: new Date(travelEndMs), end: new Date(breakEndMs) })
  }
  for (const { scene, startMs, endMs } of placed) {
    state.slots.push({
      kind: 'scene',
      sceneKey: scene.key,
      locationId: scene.locationId,
      start: new Date(startMs),
      end: new Date(endMs)
    })
  }
  state.cursorMs = cursorMs
  state.locationId = group.locationId
}

function planDay(day: PlannerDay, scenes: IndexedScene[], ranks: Map<string, number>, travelMinutes: number): DayPlan {
  const groups = groupScenes(scenes).map((group) => groupOf(group, day, ranks)).sort(compareGroups)
  const state: DayState = { cursorMs: day.startsAt.getTime(), locationId: null, slots: [], overflow: [] }
  for (const group of groups) placeGroup(group, state, travelMinutes)
  return { day: day.day, slots: state.slots, overflow: state.overflow }
}

/** Plans every day of the shoot. A scene without a day goes on day 1; a scene on a missing day is unplaced. */
export function planFilmingDays(input: DayPlannerInput): DayPlannerResult {
  const travelMinutes = input.travelMinutes ?? DEFAULT_TRAVEL_MINUTES
  const ranks = locationRanksOf(input.scenes)
  const planned = new Map<number, IndexedScene[]>()
  const unplaced: OverflowScene[] = []
  input.scenes.forEach((scene, index) => {
    const day = scene.day ?? DEFAULT_DAY
    if (!input.days.some((candidate) => candidate.day === day)) {
      unplaced.push({ sceneKey: scene.key, reason: 'no_day' })
      return
    }
    planned.set(day, [...(planned.get(day) ?? []), { scene, index }])
  })
  const days = input.days.map((day) => planDay(day, planned.get(day.day) ?? [], ranks, travelMinutes))
  return { days, unplaced }
}
